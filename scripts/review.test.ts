import { expect, test } from "bun:test";
import { checkUpgrade } from "./review";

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
