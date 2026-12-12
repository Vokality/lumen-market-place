import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { list } from "tar";
import { z } from "zod";
import { downloadUrl, listingSchema, type Listing } from "./schema";

const release = listingSchema.pick({
  repository: true,
  version: true,
  asset: true,
});
const manifest = z.object({
  version: listingSchema.shape.version,
  name: z.string().min(1),
  ragdollExtension: listingSchema
    .pick({
      id: true,
      name: true,
      description: true,
      capabilities: true,
      requiredCapabilities: true,
      optionalCapabilities: true,
    })
    .extend({
      entry: z.string().min(1),
      canDisable: z.literal(true),
    })
    .strip(),
});

export async function inspect(file: string, version: string) {
  const files = new Set<string>();
  let json = "",
    total = 0,
    invalid = false;
  await list({
    file,
    strict: true,
    async onEntry(entry) {
      const path = entry.path.replace(/\/$/, "");
      total += entry.size;
      if (entry.type === "Directory" && path === "package") return;
      if (
        !path.startsWith("package/") ||
        path.includes("\\") ||
        path
          .split("/")
          .some((part) => !part || part === "." || part === "..") ||
        !["File", "Directory"].includes(entry.type) ||
        total > 100 * 1024 * 1024 ||
        files.size >= 10000 ||
        files.has(path) ||
        path === "package/storage.json"
      )
        invalid = true;
      if (entry.type !== "File") return;
      files.add(path);
      if (path === "package/package.json") {
        if (entry.size > 256 * 1024) {
          invalid = true;
          return;
        }
        json = await entry.text();
      }
    },
  });
  if (invalid)
    throw new Error(
      "Invalid package layout, link, duplicate file, storage data or size",
    );
  const pkg = manifest.parse(JSON.parse(json));
  if (pkg.version !== version)
    throw new Error("Release and package versions differ");
  const { entry, canDisable: _, ...metadata } = pkg.ragdollExtension;
  if (!files.has("package/" + entry.replace(/^\.\//, "")))
    throw new Error("Missing built entry");
  for (const names of [
    metadata.capabilities,
    [...metadata.requiredCapabilities, ...metadata.optionalCapabilities],
  ]) {
    if (new Set(names).size !== names.length)
      throw new Error("Duplicate capability");
  }
  return metadata;
}

export async function readRelease(
  input: Pick<Listing, "repository" | "version" | "asset">,
) {
  const { repository, version, asset } = input;
  const source = release.parse({ repository, version, asset });
  const response = await fetch(downloadUrl(source), {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok || !response.body)
    throw new Error("Cannot download public release: HTTP " + response.status);
  const dir = await mkdtemp(join(tmpdir(), "lumen-review-"));
  try {
    const file = join(dir, "release.tar.gz");
    const hash = createHash("sha256");
    let size = 0;
    await Bun.write(
      file,
      new Response(
        response.body.pipeThrough(
          new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              size += chunk.length;
              if (size > 50 * 1024 * 1024)
                throw new Error("Release exceeds 50 MiB");
              hash.update(chunk);
              controller.enqueue(chunk);
            },
          }),
        ),
      ),
    );
    return {
      ...source,
      sha256: hash.digest("hex"),
      ...(await inspect(file, source.version)),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
