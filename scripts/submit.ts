import { mkdir } from "node:fs/promises";
import { readRelease } from "./archive";
import { checkMinimumVersion } from "./review";
import { listingSchema } from "./schema";
const [repository, version, asset, category, minLumenVersion, releaseNotes] =
  process.argv.slice(2);
if (!repository || !version || !asset || !releaseNotes)
  throw new Error(
    'Usage: bun run submit OWNER/REPO VERSION ASSET CATEGORY MIN_LUMEN "Release notes"',
  );
const item = listingSchema.parse({
  ...(await readRelease({ repository, version, asset })),
  category,
  minLumenVersion,
  releaseNotes,
});
checkMinimumVersion(item);
const path = "extensions/" + item.id;
await mkdir(path, { recursive: true });
await Bun.write(path + "/listing.json", JSON.stringify(item, null, 2) + "\n");
console.log("Review " + path + "/listing.json and open a pull request.");
