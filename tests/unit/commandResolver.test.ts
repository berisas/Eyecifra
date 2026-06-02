import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { defaultCliOptions } from "../../src/core/config.js";
import type { FrameworkInfo } from "../../src/core/types.js";
import { resolveInstallCommand, resolveStartCommand } from "../../src/runners/commandResolver.js";

const viteFramework: FrameworkInfo = { name: "vite-react", confidence: 0.95, evidence: [] };

test("resolves npm install command", () => {
  const command = resolveInstallCommand("npm", defaultCliOptions("."));
  assert.equal(command?.display, "npm install");
});

test("respects no-install", () => {
  const options = defaultCliOptions(".");
  options.noInstall = true;
  assert.equal(resolveInstallCommand("npm", options), undefined);
});

test("prefers dev script and adds Vite host binding", async () => {
  const command = await resolveStartCommand(path.resolve("tests/fixtures/vite-basic"), "npm", { dev: "vite" }, viteFramework, defaultCliOptions("."));
  assert.equal(command.display, "npm run dev -- --host 127.0.0.1");
});
