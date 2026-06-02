import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import { listFiles } from "../../src/utils/fs.js";
import { redactData, redactSecretText } from "../../src/safety/redactor.js";
import { validateProjectRoot } from "../../src/safety/pathGuards.js";

test("redacts likely secrets", () => {
  const text = "API_KEY=abc123 SECRET_TOKEN: ghp_abcdefghijklmnopqrstuvwxyz";
  const redacted = redactSecretText(text);
  assert.equal(redacted.includes("abc123"), false);
  assert.equal(redacted.includes("ghp_"), false);
});

test("redacts nested report-like data", () => {
  const redacted = redactData({
    run: {
      logs: ["TOKEN=abc123"],
      nested: { url: "https://example.test/?API_KEY=secret-value" }
    }
  });

  assert.equal(JSON.stringify(redacted).includes("abc123"), false);
  assert.equal(JSON.stringify(redacted).includes("secret-value"), false);
});

test("rejects broad dangerous paths", async () => {
  await assert.rejects(() => validateProjectRoot(path.parse(process.cwd()).root));
});

test("listFiles skips oversized files by default", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "codetovid-large-file-"));
  const small = path.join(root, "small.js");
  const large = path.join(root, "large.js");
  await writeFile(small, "console.log('small');");
  await writeFile(large, "x".repeat(1_000_001));

  const files = await listFiles(root);

  assert.equal(files.includes(small), true);
  assert.equal(files.includes(large), false);
});
