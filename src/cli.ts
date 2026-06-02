#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { constants } from "node:fs";
import { access, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { defaultCliOptions, isVideoStylePreset } from "./core/config.js";
import type { CliOptions } from "./core/types.js";
import { createDryRunPlan, runPipeline } from "./core/pipeline.js";
import { CodeToVidError, errorMessage } from "./core/errors.js";
import { createLogger } from "./utils/logger.js";
import { installProcessCleanup } from "./runners/processManager.js";
import { redactData } from "./safety/redactor.js";

const COMMANDS = new Set(["analyze", "run", "record", "init", "doctor"]);

installProcessCleanup();

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const logger = createLogger(options.debug, options.quiet || options.json);

  if (options.command === "doctor") {
    const result = await runDoctor();
    if (options.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else printDoctor(result);
    process.exit(result.ok ? 0 : 1);
  }

  if (options.command === "init") {
    const result = await createConfigFile(options);
    if (options.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else logger.info(result.message);
    return;
  }

  if (options.dryRun) {
    const plan = await createDryRunPlan(options);
    if (options.json) {
      process.stdout.write(`${JSON.stringify(redactData(plan), null, 2)}\n`);
    } else {
      printDryRunPlan(plan);
    }
    return;
  }

  const report = await runPipeline(options, logger);

  if (options.json) {
    process.stdout.write(`${JSON.stringify(redactData(report), null, 2)}\n`);
  } else {
    logger.info(`JSON report: ${report.output.jsonReportPath}`);
    if (report.output.featuresMarkdownPath) logger.info(`Markdown report: ${report.output.featuresMarkdownPath}`);
    if (report.output.finalVideoPath) logger.info(`Video: ${report.output.finalVideoPath}`);
    if (report.run.errors.length > 0) {
      logger.warn(`${report.run.errors.length} runtime issue(s) were recorded in the report.`);
    }
  }
}

function parseArgs(args: string[]): CliOptions {
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  let command: CliOptions["command"] = "full";
  let projectPath = ".";
  const startIndex = COMMANDS.has(args[0]) ? 1 : 0;
  if (startIndex === 1) command = args[0] as CliOptions["command"];
  if (args[startIndex] && !args[startIndex].startsWith("-")) projectPath = args[startIndex];

  const options = defaultCliOptions(projectPath);
  options.command = command;

  for (let index = startIndex + (projectPath === args[startIndex] ? 1 : 0); index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    switch (arg) {
      case "--yes":
      case "-y":
        options.yes = true;
        break;
      case "--no-install":
        options.noInstall = true;
        break;
      case "--no-video":
        options.noVideo = true;
        options.video = false;
        break;
      case "--video":
        options.video = true;
        options.noVideo = false;
        break;
      case "--no-markdown":
        options.noMarkdown = true;
        options.markdown = false;
        break;
      case "--markdown":
        options.markdown = true;
        options.noMarkdown = false;
        break;
      case "--headless":
        options.headless = true;
        break;
      case "--headed":
        options.headless = false;
        break;
      case "--debug":
        options.debug = true;
        break;
      case "--dry-run":
        options.dryRun = true;
        break;
      case "--json":
        options.json = true;
        options.quiet = true;
        break;
      case "--quiet":
        options.quiet = true;
        break;
      case "--browser-actions":
        options.browserActions = true;
        break;
      case "--no-browser-actions":
        options.browserActions = false;
        break;
      case "--form-filling":
        options.formFilling = true;
        break;
      case "--no-form-filling":
        options.formFilling = false;
        break;
      case "--no-auto-messages":
        options.autoMessages = false;
        break;
      case "--auto-messages":
        options.autoMessages = true;
        break;
      case "--video-style":
        options.videoStyle = parseVideoStyle(requireValue(arg, next));
        index += 1;
        break;
      case "--message-position":
        options.messagePosition = parseMessagePosition(requireValue(arg, next));
        index += 1;
        break;
      case "--transition-effect":
        options.transitionEffect = parseTransitionEffect(requireValue(arg, next));
        index += 1;
        break;
      case "--transition-delay":
        options.transitionDelayMs = parseNonNegativeInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--section-delay":
        options.sectionDelayMs = parseNonNegativeInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--interaction-delay":
        options.interactionDelayMs = parseNonNegativeInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--click-highlight":
        options.clickHighlight = true;
        break;
      case "--no-click-highlight":
        options.clickHighlight = false;
        break;
      case "--click-zoom":
        options.clickZoom = true;
        break;
      case "--no-click-zoom":
        options.clickZoom = false;
        break;
      case "--click-zoom-scale":
        options.clickZoomScale = parsePositiveNumber(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--click-zoom-duration":
        options.clickZoomDurationMs = parseNonNegativeInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--keep-runs":
        options.keepRuns = parseNonNegativeInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--start-command":
        options.startCommand = requireValue(arg, next);
        index += 1;
        break;
      case "--install-command":
        options.installCommand = requireValue(arg, next);
        index += 1;
        break;
      case "--port":
        options.port = parsePositiveInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--base-url":
        options.baseUrl = parseHttpUrl(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--max-pages":
        options.maxPages = parsePositiveInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--max-actions":
        options.maxActions = parsePositiveInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--timeout":
        options.timeoutSeconds = parsePositiveInteger(arg, requireValue(arg, next));
        index += 1;
        break;
      case "--config":
        options.configPath = requireValue(arg, next);
        index += 1;
        break;
      case "--output-root":
        options.outputRoot = requireValue(arg, next);
        index += 1;
        break;
      default:
        if (arg.startsWith("-")) throw new CodeToVidError(`Unknown option: ${arg}`, "UNKNOWN_OPTION");
    }
  }

  return options;
}

function requireValue(flag: string, value: string | undefined): string {
  if (!value || value.startsWith("-")) throw new CodeToVidError(`${flag} requires a value.`, "MISSING_FLAG_VALUE");
  return value;
}

function parsePositiveInteger(flag: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new CodeToVidError(`${flag} must be a positive integer.`, "INVALID_FLAG_VALUE");
  }
  return parsed;
}

function parseNonNegativeInteger(flag: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new CodeToVidError(`${flag} must be a non-negative integer.`, "INVALID_FLAG_VALUE");
  }
  return parsed;
}

function parsePositiveNumber(flag: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new CodeToVidError(`${flag} must be a positive number.`, "INVALID_FLAG_VALUE");
  }
  return parsed;
}

function parseHttpUrl(flag: string, value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("invalid protocol");
    return url.toString().replace(/\/$/, "");
  } catch {
    throw new CodeToVidError(`${flag} must be a valid HTTP or HTTPS URL.`, "INVALID_FLAG_VALUE");
  }
}

function parseVideoStyle(value: string): CliOptions["videoStyle"] {
  if (isVideoStylePreset(value)) return value;
  throw new CodeToVidError(
    "--video-style must be one of: clean-product-demo, fast-launch-video, social-short, calm-walkthrough, high-energy-demo.",
    "INVALID_FLAG_VALUE"
  );
}

function parseMessagePosition(value: string): "top" | "center" | "bottom" {
  if (value === "top" || value === "center" || value === "bottom") return value;
  throw new CodeToVidError("--message-position must be one of: top, center, bottom.", "INVALID_FLAG_VALUE");
}

function parseTransitionEffect(value: string): "none" | "fade" {
  if (value === "none" || value === "fade") return value;
  throw new CodeToVidError("--transition-effect must be one of: none, fade.", "INVALID_FLAG_VALUE");
}

function printDryRunPlan(plan: Awaited<ReturnType<typeof createDryRunPlan>>): void {
  const lines = [
    "CodeToVideo dry run",
    `Project: ${plan.projectName}`,
    `Path: ${plan.projectRoot}`,
    `Framework: ${plan.framework.name} (${Math.round(plan.framework.confidence * 100)}% confidence)`,
    `Package manager: ${plan.packageManager ?? "unknown"}`,
    `Install: ${plan.installCommand ?? "skipped"}`,
    `Start: ${plan.startCommand ?? "skipped"}`,
    `Base URL: ${plan.baseUrl ?? "detected at runtime"}`,
    `Output: ${plan.outputRoot}`,
    `Browser: ${plan.browserPlan.willExplore ? "will explore" : "will not explore"}`,
    `Video style: ${plan.browserPlan.videoStyle ?? "default"}`,
    `Actions: ${plan.browserPlan.browserActions ? "enabled" : "disabled"}`,
    `Form filling: ${plan.browserPlan.formFilling ? "enabled" : "disabled"}`
  ];

  if (plan.warnings.length > 0) {
    lines.push("Warnings:");
    lines.push(...plan.warnings.map((warning) => `- ${warning}`));
  }

  process.stdout.write(`${lines.join("\n")}\n`);
}

interface DoctorCheck {
  name: string;
  ok: boolean;
  detail: string;
}

interface DoctorResult {
  ok: boolean;
  checks: DoctorCheck[];
}

async function runDoctor(): Promise<DoctorResult> {
  const checks: DoctorCheck[] = [];
  checks.push({ name: "node", ok: Number(process.versions.node.split(".")[0]) >= 20, detail: process.version });

  try {
    const npmVersion = os.platform() === "win32"
      ? execFileSync("cmd.exe", ["/d", "/s", "/c", "npm --version"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
      : execFileSync("npm", ["--version"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    checks.push({ name: "npm", ok: true, detail: npmVersion });
  } catch {
    checks.push({ name: "npm", ok: false, detail: "npm was not found on PATH" });
  }

  try {
    const { chromium } = await import("playwright");
    const executablePath = chromium.executablePath();
    await access(executablePath, constants.F_OK);
    checks.push({ name: "playwright-chromium", ok: true, detail: executablePath });
  } catch {
    checks.push({ name: "playwright-chromium", ok: false, detail: "Run `npx playwright install chromium`" });
  }

  try {
    const ffmpegVersion = execFileSync("ffmpeg", ["-version"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split(/\r?\n/)[0];
    checks.push({ name: "ffmpeg", ok: true, detail: ffmpegVersion });
  } catch {
    checks.push({ name: "ffmpeg", ok: true, detail: "optional; not installed" });
  }

  return { ok: checks.every((check) => check.ok), checks };
}

function printDoctor(result: DoctorResult): void {
  const lines = ["CodeToVideo doctor"];
  for (const check of result.checks) {
    lines.push(`${check.ok ? "OK" : "FAIL"} ${check.name}: ${check.detail}`);
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

async function createConfigFile(options: CliOptions): Promise<{ path: string; message: string }> {
  const targetPath = path.resolve(options.projectPath, options.configPath ?? "codetovid.config.json");
  try {
    await access(targetPath, constants.F_OK);
    throw new CodeToVidError(`Config already exists: ${targetPath}`, "CONFIG_EXISTS");
  } catch (error) {
    if (error instanceof CodeToVidError) throw error;
  }

  const config = {
    installCommand: "npm install",
    startCommand: "npm run dev",
    baseUrl: "http://localhost:5173",
    port: 5173,
    maxPages: 20,
    maxActions: 80,
    headless: true,
    recordVideo: true,
    videoStyle: "clean-product-demo",
    autoMessages: true,
    messagePosition: "bottom",
    transitionEffect: "fade",
    transitionDelayMs: 900,
    sectionDelayMs: 500,
    interactionDelayMs: 0,
    clickHighlight: true,
    clickZoom: true,
    clickZoomScale: 1.08,
    clickZoomDurationMs: 650,
    browserActions: true,
    formFilling: true,
    keepRuns: 1,
    excludePaths: ["node_modules", ".git", "dist", "build", ".next"]
  };

  await writeFile(targetPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return { path: targetPath, message: `Created config: ${targetPath}` };
}

function printHelp(): void {
  process.stdout.write(`CodeToVideo

Usage:
  codetovid <project-path> [options]
  codetovid analyze <project-path> [options]
  codetovid run <project-path> [options]
  codetovid record <project-path> [options]
  codetovid init <project-path> [options]
  codetovid doctor [options]

Options:
  --yes                         Allow inferred dependency installation
  --no-install                  Skip dependency installation
  --video / --no-video          Enable or disable Playwright video recording
  --markdown / --no-markdown    Enable or disable FEATURES.md generation
  --start-command <command>     Manually provide start command
  --install-command <command>   Manually provide install command
  --port <number>               Expected local app port
  --base-url <url>              Existing URL to explore instead of starting app
  --max-pages <number>          Maximum pages to visit
  --max-actions <number>        Maximum browser actions
  --timeout <seconds>           Global timeout
  --headless / --headed         Browser mode
  --dry-run                     Print planned commands and outputs without running
  --json                        Print machine-readable JSON to stdout
  --quiet                       Suppress normal log output
  --browser-actions / --no-browser-actions
                                Enable or disable button clicking
  --form-filling / --no-form-filling
                                Enable or disable safe form filling
  --video-style <preset>        clean-product-demo, fast-launch-video, social-short,
                                calm-walkthrough, or high-energy-demo
  --auto-messages               Show generated overlay messages in videos
  --no-auto-messages            Hide generated overlay messages in videos
  --message-position <position> top, center, or bottom
  --transition-effect <effect>  none or fade
  --transition-delay <ms>       Delay for transition messages
  --section-delay <ms>          Delay after section/view messages
  --interaction-delay <ms>      Delay after browser interactions
  --click-highlight / --no-click-highlight
                                Enable or disable cursor/click pulse
  --click-zoom / --no-click-zoom
                                Enable or disable zoom toward clicked controls
  --click-zoom-scale <number>   Zoom scale for clicked controls
  --click-zoom-duration <ms>    Duration for clicked-control zoom
  --keep-runs <number>          Timestamped runs to keep per project; 0 keeps all
  --config <path>               Use codetovid.config.json
  --output-root <path>          Store artifacts under a custom central output folder
  --debug                       Verbose logs
`);
}

main().catch((error: unknown) => {
  process.stderr.write(`[ERROR] ${errorMessage(error)}\n`);
  process.exit(error instanceof CodeToVidError ? 2 : 1);
});
