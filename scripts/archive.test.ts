import { expect, test } from "bun:test";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { create } from "tar";
import { inspect } from "./archive";
import { catalogSchema, downloadUrl } from "./schema";

test("review reads metadata without executing the submitted code", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "market-test-"));
  const file = join(cwd, "release.tar.gz");
  try {
    await mkdir(join(cwd, "package"));
    const metadata: Awaited<ReturnType<typeof inspect>> = {
      id: "example",
      name: "Example",
      description: "Example description",
      capabilities: ["tools"],
      requiredCapabilities: ["storage"],
      optionalCapabilities: [],
    };
    await Bun.write(
      join(cwd, "package/package.json"),
      JSON.stringify({
        name: "example",
        version: "1.0.0",
        ragdollExtension: {
          ...metadata,
          canDisable: true,
          entry: "./index.js",
        },
      }),
    );
    await create({ file, cwd, gzip: true }, ["package"]);
    await expect(inspect(file, "1.0.0")).rejects.toThrow("Missing built entry");
    await Bun.write(
      join(cwd, "package/index.js"),
      'throw Error("Must never execute")',
    );
    await create({ file, cwd, gzip: true }, ["package"]);
    expect(await inspect(file, "1.0.0")).toEqual(metadata);
    await expect(inspect(file, "2.0.0")).rejects.toThrow("versions differ");
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
test("only reviewed GitHub release assets can be represented", () => {
  const entry: ReturnType<typeof catalogSchema.parse>["extensions"][number] = {
    id: "example",
    name: "Example",
    description: "Demo",
    version: "1.0.0",
    repository: "example/demo",
    category: "Games",
    minLumenVersion: "0.1.12",
    releaseNotes: "Initial release",
    sha256: "0".repeat(64),
    asset: "ragdoll-demo.tar.gz",
    capabilities: ["tools"],
    requiredCapabilities: [],
    optionalCapabilities: [],
    icon: false,
    preview: false,
    featured: false,
  };
  const catalog: ReturnType<typeof catalogSchema.parse> = {
    schemaVersion: 1,
    revision: "a".repeat(40),
    extensions: [entry],
  };
  expect(catalogSchema.parse(catalog)).toEqual(catalog);
  expect(downloadUrl(entry)).toBe(
    "https://github.com/example/demo/releases/download/v1.0.0/ragdoll-demo.tar.gz",
  );
  expect(
    catalogSchema.safeParse({ ...catalog, extensions: [entry, entry] }).success,
  ).toBe(false);
  expect(
    catalogSchema.safeParse({
      ...catalog,
      extensions: [{ ...entry, repository: "example/../demo" }],
    }).success,
  ).toBe(false);
});
