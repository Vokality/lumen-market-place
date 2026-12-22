import { listingSchema, type Catalog, type Listing } from "./schema";

type Release = Pick<Listing, "repository" | "version" | "sha256" | "asset">;

type Capability = Listing["capabilities"][number];

/** Capabilities added after the first catalog, with the Lumen release that
 * introduced each one. */
const introducedIn = new Map<Capability, string>([
  ["views", "0.1.18"],
  ["references", "0.1.18"],
]);

export function checkMinimumVersion(
  listing: Pick<Listing, "capabilities" | "minLumenVersion">,
) {
  for (const capability of listing.capabilities) {
    const introduced = introducedIn.get(capability);
    if (introduced && Bun.semver.order(listing.minLumenVersion, introduced) < 0)
      throw new Error(
        `'${capability}' needs Lumen ${introduced}. Set the minimum Lumen version to ${introduced} or later`,
      );
  }
}

/** Lumen 0.1.17 and earlier reject the whole catalog over one capability they
 * don't know, so their feed leaves those names out. The minimum version still
 * stops them from installing the release. */
export function legacyCatalog(catalog: Catalog): Catalog {
  return {
    ...catalog,
    schemaVersion: 1,
    extensions: catalog.extensions.flatMap((entry) => {
      const capabilities = entry.capabilities.filter(
        (capability) => !introducedIn.has(capability),
      );
      return capabilities.length ? [{ ...entry, capabilities }] : [];
    }),
  };
}

export function checkUpgrade(previous: Release, next: Release) {
  if (previous.repository !== next.repository)
    throw new Error("An existing ID cannot switch repositories");
  const order = Bun.semver.order(previous.version, next.version);
  if (
    order > 0 ||
    (order === 0 &&
      (next.sha256 !== previous.sha256 || next.asset !== previous.asset))
  )
    throw new Error("Publish a higher release version to change the package");
}

export function reviewChangedListing(
  base: string,
  path: string,
  next: Listing,
) {
  const lookup = Bun.spawnSync(["git", "ls-tree", base, "--", path]);
  if (lookup.exitCode !== 0) throw new Error(lookup.stderr.toString());
  if (!lookup.stdout.length) return;
  const previous = Bun.spawnSync(["git", "show", base + ":" + path]);
  if (previous.exitCode !== 0) throw new Error(previous.stderr.toString());
  checkUpgrade(
    listingSchema.parse(JSON.parse(previous.stdout.toString())),
    next,
  );
}
