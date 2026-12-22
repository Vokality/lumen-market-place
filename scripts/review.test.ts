import { expect, test } from "bun:test";
import { checkMinimumVersion, checkUpgrade, legacyCatalog } from "./review";
import type { Catalog, CatalogEntry } from "./schema";

test("rejects publisher changes, replaced archives and downgrades while allowing artwork changes", () => {
  const previous = {
    repository: "example/demo",
    version: "1.9.0",
    asset: "ragdoll-demo.tar.gz",
    sha256: "a".repeat(64),
  };
  expect(() => checkUpgrade(previous, previous)).not.toThrow();
  expect(() =>
    checkUpgrade(previous, {
      ...previous,
      version: "1.10.0",
      sha256: "b".repeat(64),
    }),
  ).not.toThrow();
  expect(() =>
    checkUpgrade(previous, {
      ...previous,
      repository: "other/demo",
      version: "1.10.0",
    }),
  ).toThrow("repositories");
  for (const change of [
    { asset: "ragdoll-other.tar.gz" },
    { sha256: "c".repeat(64) },
    { version: "1.8.0" },
  ]) {
    expect(() => checkUpgrade(previous, { ...previous, ...change })).toThrow(
      "higher release",
    );
  }
});

test("requires a Lumen version that supports every capability", () => {
  expect(() =>
    checkMinimumVersion({
      capabilities: ["tools", "slots"],
      minLumenVersion: "0.1.12",
    }),
  ).not.toThrow();
  expect(() =>
    checkMinimumVersion({
      capabilities: ["tools", "references"],
      minLumenVersion: "0.1.18",
    }),
  ).not.toThrow();
  expect(() =>
    checkMinimumVersion({
      capabilities: ["tools", "views"],
      minLumenVersion: "0.1.17",
    }),
  ).toThrow("'views' needs Lumen 0.1.18");
});

test("keeps the feed for earlier Lumen releases readable", () => {
  const entry: CatalogEntry = {
    id: "example",
    name: "Example",
    description: "Demo",
    version: "1.0.0",
    repository: "example/demo",
    category: "Games",
    minLumenVersion: "0.1.18",
    releaseNotes: "Initial release",
    sha256: "0".repeat(64),
    asset: "ragdoll-demo.tar.gz",
    capabilities: ["tools", "references"],
    requiredCapabilities: ["storage"],
    optionalCapabilities: [],
    icon: false,
    preview: false,
    featured: false,
  };
  const catalog: Catalog = {
    schemaVersion: 2,
    revision: "a".repeat(40),
    extensions: [
      entry,
      { ...entry, id: "mentions", capabilities: ["references"] },
    ],
  };
  expect(legacyCatalog(catalog)).toEqual({
    ...catalog,
    schemaVersion: 1,
    extensions: [{ ...entry, capabilities: ["tools"] }],
  });
});
