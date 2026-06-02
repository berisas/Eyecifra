import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { defaultCliOptions } from "../../src/core/config.js";
import { createDryRunPlan, runPipeline } from "../../src/core/pipeline.js";
import { createLogger } from "../../src/utils/logger.js";
import { writeSiteSummary } from "../../src/output/siteSummaryWriter.js";
import { createVideoPlan, writeVideoPlan } from "../../src/output/videoPlanWriter.js";
import type { RunReport } from "../../src/core/types.js";

test("analyze mode writes stable JSON and Markdown outputs", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-"));
  const options = defaultCliOptions(path.resolve("tests/fixtures/static-html-basic"));
  options.command = "analyze";
  options.outputRoot = outputRoot;

  const report = await runPipeline(options, createLogger(false));

  assert.equal(report.schemaVersion, 1);
  assert.ok(report.durationMs >= 0);
  assert.ok(report.environment.node.startsWith("v"));
  assert.equal(report.project.framework.name, "static-html");
  assert.ok(report.output.jsonReportPath);
  assert.ok(report.output.featuresMarkdownPath);

  const markdown = await readFile(report.output.featuresMarkdownPath!, "utf8");
  assert.match(markdown, /Project Feature Report/);
  assert.match(markdown, /## Contents/);
  assert.match(markdown, /Routes And Pages/);
});

test("baseUrl mode uses existing app path without install or start command", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-base-url-"));
  const options = defaultCliOptions(path.resolve("tests/fixtures/static-html-basic"));
  options.outputRoot = outputRoot;
  options.baseUrl = "http://127.0.0.1:9";
  options.timeoutSeconds = 1;

  const report = await runPipeline(options, createLogger(false));

  assert.equal(report.run.succeeded, false);
  assert.equal(report.run.installCommand, undefined);
  assert.equal(report.run.startCommand, undefined);
  assert.ok(report.run.errors.some((error) => error.includes("Existing app URL was not reachable")));
});

test("non-local baseUrl records a production safety warning", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-prod-url-"));
  const options = defaultCliOptions(path.resolve("tests/fixtures/static-html-basic"));
  options.command = "analyze";
  options.outputRoot = outputRoot;
  options.baseUrl = "https://example.com";

  const report = await runPipeline(options, createLogger(false, true));

  assert.ok(report.project.warnings.some((warning) => warning.includes("Base URL is not local")));
});

test("dry run reports planned commands without creating output directories", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-dry-run-"));
  const options = defaultCliOptions(path.resolve("tests/fixtures/static-html-basic"));
  options.outputRoot = outputRoot;
  options.dryRun = true;

  const plan = await createDryRunPlan(options);

  assert.equal(plan.projectName, "static-html-basic");
  assert.equal(plan.framework.name, "static-html");
  assert.equal(plan.browserPlan.willInstall, false);
  assert.ok(plan.outputRoot.startsWith(outputRoot));

  await assert.rejects(() => readFile(plan.jsonReportPath!, "utf8"));
});

test("dry run requires yes before inferred dependency install", async () => {
  const options = defaultCliOptions(path.resolve("tests/fixtures/vite-basic"));
  options.dryRun = true;

  const withoutYes = await createDryRunPlan(options);
  assert.equal(withoutYes.installCommand, "npm install");
  assert.equal(withoutYes.browserPlan.willInstall, false);

  options.yes = true;
  const withYes = await createDryRunPlan(options);
  assert.equal(withYes.browserPlan.willInstall, true);
});


test("noMarkdown suppresses FEATURES output", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-no-markdown-"));
  const options = defaultCliOptions(path.resolve("tests/fixtures/static-html-basic"));
  options.command = "analyze";
  options.outputRoot = outputRoot;
  options.noMarkdown = true;
  options.markdown = false;

  const report = await runPipeline(options, createLogger(false, true));

  assert.equal(report.output.featuresMarkdownPath, undefined);
  assert.ok(report.output.jsonReportPath);
});

test("config file and excludePaths affect analysis", async () => {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-config-"));
  await mkdir(path.join(projectRoot, "ignored"), { recursive: true });
  await writeFile(path.join(projectRoot, "index.html"), "<title>Visible</title><main></main>");
  await writeFile(path.join(projectRoot, "ignored", "profile.html"), "<a href=\"/profile\">Profile</a>");
  const configPath = path.join(projectRoot, "codetovid.config.json");
  await writeFile(configPath, JSON.stringify({ excludePaths: ["ignored"], maxPages: 3 }, null, 2));

  const options = defaultCliOptions(projectRoot);
  options.command = "analyze";
  options.configPath = configPath;
  options.outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-config-out-"));

  const report = await runPipeline(options, createLogger(false, true));

  assert.equal(report.project.routes.some((route) => route.path === "/profile"), false);
});

test("failing start command still writes partial report errors", async () => {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-failing-start-"));
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-failing-start-out-"));
  await writeFile(path.join(projectRoot, "package.json"), JSON.stringify({
    name: "failing-start",
    scripts: {
      dev: "node -e \"process.exit(1)\""
    }
  }, null, 2));

  const options = defaultCliOptions(projectRoot);
  options.outputRoot = outputRoot;
  options.noInstall = true;
  options.timeoutSeconds = 1;

  const report = await runPipeline(options, createLogger(false, true));

  assert.equal(report.run.succeeded, false);
  assert.ok(report.run.errors.length > 0);
  assert.ok(report.output.jsonReportPath);
  await readFile(report.output.jsonReportPath!, "utf8");
});

test("site summary writer explains collected page text for editing", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-site-summary-"));
  const report: RunReport = {
    schemaVersion: 1,
    version: "0.1.0",
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:00:01.000Z",
    durationMs: 1000,
    environment: { os: "test", arch: "x64", node: "v20.0.0" },
    project: {
      projectRoot: "project",
      projectName: "draw-a-project",
      framework: { name: "vite-react", confidence: 0.9, evidence: [] },
      packageManager: "npm",
      scripts: {},
      routes: [],
      components: [],
      forms: [],
      detectedFeatures: [{ id: "canvas", title: "Editing/creation interface", description: "Canvas detected.", source: "static", confidence: 0.8, status: "detected" }],
      envHints: [],
      warnings: []
    },
    run: { succeeded: true, logs: [], errors: [] },
    browser: {
      visitedUrls: ["http://localhost:5173"],
      actions: [],
      screenshots: [],
      videos: [],
      confirmedFeatures: [],
      pageSummaries: [{
        url: "http://localhost:5173",
        title: "Draw A Project",
        headings: ["Sketch your project"],
        sections: [{ label: "Canvas", text: "Draw shapes and organize project ideas visually." }],
        links: [],
        buttons: ["Export", "Clear"],
        fields: [{ label: "Project name", type: "text" }],
        visibleText: "Sketch your project Draw shapes and organize project ideas visually. Export Clear"
      }]
    },
    output: { jsonReportPath: path.join(outputRoot, "RUN_REPORT.json") }
  };
  const filePath = path.join(outputRoot, "SITE_SUMMARY.md");

  await writeSiteSummary(report, filePath);
  const markdown = await readFile(filePath, "utf8");

  assert.match(markdown, /Site Summary For Video Editing/);
  assert.match(markdown, /Sketch your project/);
  assert.match(markdown, /Editing Cues/);
});

test("video plan prioritizes page text and writes JSON", async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), "codetovid-test-video-plan-"));
  const project = {
    projectRoot: "project",
    projectName: "draw-a-project",
    framework: { name: "vite-react" as const, confidence: 0.9, evidence: [] },
    packageManager: "npm" as const,
    scripts: {},
    routes: [],
    components: [],
    forms: [],
    detectedFeatures: [{ id: "canvas", title: "Editing/creation interface", description: "Canvas detected.", source: "static" as const, confidence: 0.8, status: "detected" as const }],
    envHints: [],
    warnings: []
  };
  const plan = createVideoPlan(project, [{
    url: "http://localhost:5173",
    title: "Draw A Project",
    headings: ["Sketch your project"],
    sections: [{ label: "Canvas", text: "Create and draw project diagrams on a canvas." }],
    links: [],
    buttons: ["Export", "Delete"],
    fields: [],
    visibleText: "Create draw project canvas export"
  }]);
  const filePath = path.join(outputRoot, "VIDEO_PLAN.json");

  await writeVideoPlan(plan, filePath);
  const json = JSON.parse(await readFile(filePath, "utf8"));

  assert.equal(json.title, "draw-a-project walkthrough");
  assert.equal(json.clickTargets[0].label, "Export");
  assert.ok(json.sectionCallouts.some((section: { label: string }) => section.label === "Canvas"));
});
