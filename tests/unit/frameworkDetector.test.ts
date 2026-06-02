import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { detectFramework } from "../../src/analyzers/frameworkDetector.js";
import { detectPackageManager, readPackageJson } from "../../src/analyzers/packageAnalyzer.js";

const fixtureRoot = path.resolve("tests/fixtures/vite-basic");

test("detects Vite React from package.json and config", async () => {
  const pkg = await readPackageJson(fixtureRoot);
  const framework = await detectFramework(fixtureRoot, pkg);

  assert.equal(framework.name, "vite-react");
  assert.ok(framework.confidence >= 0.9);
  assert.ok(framework.evidence.some((item) => item.includes("vite")));
});

test("falls back to npm package manager without lockfile", async () => {
  assert.equal(await detectPackageManager(fixtureRoot), "npm");
});
