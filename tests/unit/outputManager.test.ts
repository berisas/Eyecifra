import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { mkdtemp, mkdir, writeFile, readdir } from "node:fs/promises";
import os from "node:os";
import { createOutputPaths, updateLatestOutput } from "../../src/output/outputManager.js";

test("default outputs are stored outside the analyzed project", async () => {
  const projectRoot = path.resolve("tests/fixtures/static-html-basic");
  const outputs = await createOutputPaths(projectRoot);

  assert.equal(outputs.root.includes(`${path.sep}static-html-basic${path.sep}codetovid-output${path.sep}`), false);
  assert.ok(outputs.root.includes(`${path.sep}codetovidOutputs${path.sep}`));
  assert.ok(outputs.root.includes(`static-html-basic-`));
  assert.ok(outputs.latestDir.endsWith(`${path.sep}latest`));
});

test("updating latest deletes older timestamped runs", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-output-cleanup-"));
  const projectRoot = path.join(tempRoot, "sample-project");
  await mkdir(projectRoot, { recursive: true });

  const outputs = await createOutputPaths(projectRoot, path.join(tempRoot, "codetovidOutputs"));
  const projectOutputRoot = path.dirname(outputs.root);
  const oldRun = path.join(projectOutputRoot, "2026-01-01T00-00-00-000Z");
  await mkdir(oldRun, { recursive: true });
  await writeFile(path.join(oldRun, "RUN_REPORT.json"), "{}");
  await writeFile(path.join(outputs.root, "RUN_REPORT.json"), "{}");

  await updateLatestOutput(outputs);

  const entries = await readdir(projectOutputRoot);
  assert.equal(entries.includes("2026-01-01T00-00-00-000Z"), false);
  assert.equal(entries.includes("latest"), true);
  assert.equal(entries.includes(path.basename(outputs.root)), true);
});

test("keepRuns zero preserves timestamped runs", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-output-keep-"));
  const projectRoot = path.join(tempRoot, "sample-project");
  await mkdir(projectRoot, { recursive: true });

  const outputs = await createOutputPaths(projectRoot, path.join(tempRoot, "codetovidOutputs"));
  const projectOutputRoot = path.dirname(outputs.root);
  const oldRun = path.join(projectOutputRoot, "2026-01-01T00-00-00-000Z");
  await mkdir(oldRun, { recursive: true });
  await writeFile(path.join(oldRun, "RUN_REPORT.json"), "{}");
  await writeFile(path.join(outputs.root, "RUN_REPORT.json"), "{}");

  await updateLatestOutput(outputs, 0);

  const entries = await readdir(projectOutputRoot);
  assert.equal(entries.includes("2026-01-01T00-00-00-000Z"), true);
  assert.equal(entries.includes("latest"), true);
});
