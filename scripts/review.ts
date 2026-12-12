import { listingSchema, type Listing } from "./schema";

type Release = Pick<Listing, "repository" | "version" | "sha256" | "asset">;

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
