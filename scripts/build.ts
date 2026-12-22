import {
  checkMinimumVersion,
  legacyCatalog,
  reviewChangedListing,
} from "./review";
import { readdir, lstat } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { readRelease } from "./archive";
import { catalogSchema, listingSchema, type Catalog } from "./schema";

const reserved = new Set([
  "character",
  "tasks",
  "working-list",
  "notes",
  "spotify",
]);
const firstParty = new Set([
  "pomodoro",
  "tic-tac-toe",
  "flash-cards",
  "canvas",
  "weather-companion",
  "habits",
  "garden",
  "daily-briefing",
]);

async function image(path: string, limit: number) {
  const file = Bun.file(path);
  if (file.size > limit) throw new Error("Oversized PNG: " + path);
  const bytes = Buffer.from(await file.slice(0, 24).arrayBuffer());
  if (
    bytes.length < 24 ||
    bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
    bytes.readUInt32BE(16) > 2400 ||
    bytes.readUInt32BE(20) > 2400
  )
    throw new Error("Invalid PNG or dimensions: " + path);
}
export async function build(
  revision: string,
  changed?: Set<string>,
  base?: string,
) {
  const featured = z
    .array(listingSchema.shape.id)
    .parse(await Bun.file("featured.json").json());
  const extensions = [];
  for (const dir of (await readdir("extensions", { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    if (dir.name === ".gitkeep" && dir.isFile()) continue;
    const id = listingSchema.shape.id.parse(dir.name);
    if (!dir.isDirectory() || reserved.has(id))
      throw new Error("Invalid or reserved extension: " + id);
    const path = "extensions/" + id + "/";
    const files = await readdir(path);
    for (const f of files) {
      if (
        !["listing.json", "icon.png", "preview.png"].includes(f) ||
        !(await lstat(path + f)).isFile()
      )
        throw new Error("Unexpected file: " + path + f);
    }
    const listing = listingSchema.parse(
      await Bun.file(path + "listing.json").json(),
    );
    if (
      firstParty.has(id) &&
      (listing.repository !== "Vokality/ragdoll" ||
        listing.asset !== "ragdoll-" + id + ".tar.gz")
    )
      throw new Error("Only Vokality can publish " + id);
    if (listing.id !== id) throw new Error("Folder must match ID: " + id);
    checkMinimumVersion(listing);
    if (!changed || changed.has(id)) {
      console.log("Checking " + id + " " + listing.version);
      if (base) reviewChangedListing(base, path + "listing.json", listing);
      const actual = await readRelease(listing);
      if (!isDeepStrictEqual(listing, { ...listing, ...actual }))
        throw new Error(
          id + ": listing does not match release. Run bun run submit again.",
        );
    }
    const icon = files.includes("icon.png"),
      preview = files.includes("preview.png");
    if (icon) await image(path + "icon.png", 128 * 1024);
    if (preview) await image(path + "preview.png", 1024 * 1024);
    extensions.push({
      ...listing,
      icon,
      preview,
      featured: featured.includes(id),
    });
  }
  for (const id of featured)
    if (!extensions.some((e) => e.id === id))
      throw new Error("Unknown featured extension: " + id);
  return catalogSchema.parse({ schemaVersion: 2, revision, extensions });
}
function serialize(catalog: Catalog) {
  const payload = JSON.stringify(catalog);
  if (Buffer.byteLength(payload) > 2 * 1024 * 1024)
    throw new Error("Catalog exceeds 2 MiB");
  return payload;
}
if (import.meta.main) {
  const { GITHUB_SHA, BASE_SHA, RUNNER_TEMP } = process.env;
  let changed: Set<string> | undefined;
  if (BASE_SHA && !/^0+$/.test(BASE_SHA)) {
    const diff = Bun.spawnSync([
      "git",
      "diff",
      "--no-renames",
      "--name-only",
      "-z",
      BASE_SHA,
      "HEAD",
      "--",
      "extensions",
    ]);
    if (diff.exitCode !== 0) throw new Error(diff.stderr.toString());
    changed = new Set(
      diff.stdout
        .toString()
        .split("\0")
        .map((path) => path.split("/")[1] ?? ""),
    );
  }
  const catalog = await build(
    GITHUB_SHA ?? "0".repeat(40),
    changed,
    changed ? BASE_SHA : undefined,
  );
  const feeds = {
    "catalog.json": serialize(legacyCatalog(catalog)),
    "catalog-v2.json": serialize(catalog),
  };
  for (const [name, payload] of Object.entries(feeds)) {
    if (RUNNER_TEMP) await Bun.write(RUNNER_TEMP + "/" + name, payload);
    console.log(name + " ready (" + Buffer.byteLength(payload) + " bytes)");
  }
}
