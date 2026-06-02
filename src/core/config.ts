import path from "node:path";
import type { CliOptions, CodeToVidConfig, VideoStylePreset } from "./types.js";
import { readJson } from "../utils/fs.js";
import { CodeToVidError } from "./errors.js";

const DEFAULT_TIMEOUT_SECONDS = 180;
const DEFAULT_MAX_PAGES = 20;
const DEFAULT_MAX_ACTIONS = 80;
const DEFAULT_TRANSITION_DELAY_MS = 900;
const DEFAULT_SECTION_DELAY_MS = 500;
const DEFAULT_INTERACTION_DELAY_MS = 0;
const DEFAULT_KEEP_RUNS = 1;

const VIDEO_STYLE_PRESETS: Record<VideoStylePreset, Required<Pick<
  CodeToVidConfig,
  | "autoMessages"
  | "messagePosition"
  | "transitionDelayMs"
  | "sectionDelayMs"
  | "interactionDelayMs"
  | "transitionEffect"
  | "clickHighlight"
  | "clickZoom"
  | "clickZoomScale"
  | "clickZoomDurationMs"
>>> = {
  "clean-product-demo": {
    autoMessages: true,
    messagePosition: "bottom",
    transitionDelayMs: 900,
    sectionDelayMs: 500,
    interactionDelayMs: 100,
    transitionEffect: "fade",
    clickHighlight: true,
    clickZoom: true,
    clickZoomScale: 1.08,
    clickZoomDurationMs: 650
  },
  "fast-launch-video": {
    autoMessages: true,
    messagePosition: "center",
    transitionDelayMs: 520,
    sectionDelayMs: 300,
    interactionDelayMs: 40,
    transitionEffect: "fade",
    clickHighlight: true,
    clickZoom: true,
    clickZoomScale: 1.14,
    clickZoomDurationMs: 430
  },
  "social-short": {
    autoMessages: true,
    messagePosition: "bottom",
    transitionDelayMs: 620,
    sectionDelayMs: 420,
    interactionDelayMs: 60,
    transitionEffect: "fade",
    clickHighlight: true,
    clickZoom: true,
    clickZoomScale: 1.18,
    clickZoomDurationMs: 500
  },
  "calm-walkthrough": {
    autoMessages: true,
    messagePosition: "bottom",
    transitionDelayMs: 1200,
    sectionDelayMs: 850,
    interactionDelayMs: 200,
    transitionEffect: "fade",
    clickHighlight: true,
    clickZoom: false,
    clickZoomScale: 1.04,
    clickZoomDurationMs: 700
  },
  "high-energy-demo": {
    autoMessages: true,
    messagePosition: "center",
    transitionDelayMs: 420,
    sectionDelayMs: 260,
    interactionDelayMs: 20,
    transitionEffect: "fade",
    clickHighlight: true,
    clickZoom: true,
    clickZoomScale: 1.22,
    clickZoomDurationMs: 360
  }
};

export async function loadConfig(projectRoot: string, configPath?: string): Promise<CodeToVidConfig> {
  const resolved = configPath ? path.resolve(configPath) : path.join(projectRoot, "codetovid.config.json");
  return (await readJson<CodeToVidConfig>(resolved)) ?? {};
}

export function mergeOptionsWithConfig(options: CliOptions, config: CodeToVidConfig): CliOptions {
  const videoStyle = options.videoStyle ?? config.videoStyle ?? "clean-product-demo";
  if (!isVideoStylePreset(videoStyle)) {
    throw new CodeToVidError(
      "videoStyle must be one of: clean-product-demo, fast-launch-video, social-short, calm-walkthrough, high-energy-demo.",
      "INVALID_CONFIG"
    );
  }

  const preset = VIDEO_STYLE_PRESETS[videoStyle];
  const merged = {
    ...options,
    installCommand: options.installCommand ?? config.installCommand,
    startCommand: options.startCommand ?? config.startCommand,
    baseUrl: options.baseUrl ?? config.baseUrl,
    port: options.port ?? config.port,
    maxPages: options.maxPages ?? config.maxPages ?? DEFAULT_MAX_PAGES,
    maxActions: options.maxActions ?? config.maxActions ?? DEFAULT_MAX_ACTIONS,
    headless: options.headless ?? config.headless ?? true,
    recordVideo: options.noVideo ? false : options.video ? true : config.recordVideo ?? true,
    videoStyle,
    autoMessages: options.autoMessages ?? config.autoMessages ?? preset.autoMessages,
    messagePosition: options.messagePosition ?? config.messagePosition ?? preset.messagePosition,
    transitionDelayMs: options.transitionDelayMs ?? config.transitionDelayMs ?? preset.transitionDelayMs ?? DEFAULT_TRANSITION_DELAY_MS,
    sectionDelayMs: options.sectionDelayMs ?? config.sectionDelayMs ?? preset.sectionDelayMs ?? DEFAULT_SECTION_DELAY_MS,
    interactionDelayMs: options.interactionDelayMs ?? config.interactionDelayMs ?? preset.interactionDelayMs ?? DEFAULT_INTERACTION_DELAY_MS,
    transitionEffect: options.transitionEffect ?? config.transitionEffect ?? preset.transitionEffect,
    clickHighlight: options.clickHighlight ?? config.clickHighlight ?? preset.clickHighlight,
    clickZoom: options.clickZoom ?? config.clickZoom ?? preset.clickZoom,
    clickZoomScale: options.clickZoomScale ?? config.clickZoomScale ?? preset.clickZoomScale,
    clickZoomDurationMs: options.clickZoomDurationMs ?? config.clickZoomDurationMs ?? preset.clickZoomDurationMs,
    browserActions: options.browserActions ?? config.browserActions ?? true,
    formFilling: options.formFilling ?? config.formFilling ?? true,
    keepRuns: options.keepRuns ?? config.keepRuns ?? DEFAULT_KEEP_RUNS,
    env: { ...config.env, ...options.env },
    demoCredentials: { ...config.demoCredentials, ...options.demoCredentials },
    excludePaths: options.excludePaths ?? config.excludePaths ?? [],
    outputRoot: options.outputRoot ?? config.outputRoot,
    timeoutSeconds: options.timeoutSeconds || DEFAULT_TIMEOUT_SECONDS
  };
  return validateOptions(merged);
}

export function defaultCliOptions(projectPath: string): CliOptions {
  return {
    command: "full",
    projectPath,
    yes: false,
    noInstall: false,
    noVideo: false,
    noMarkdown: false,
    markdown: true,
    video: false,
    debug: false,
    dryRun: false,
    json: false,
    quiet: false,
    timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
    headless: undefined
  };
}

function validateOptions(options: CliOptions): CliOptions {
  positiveInteger("maxPages", options.maxPages);
  positiveInteger("maxActions", options.maxActions);
  positiveInteger("timeoutSeconds", options.timeoutSeconds);
  optionalPositiveInteger("port", options.port);
  optionalNonNegativeInteger("transitionDelayMs", options.transitionDelayMs);
  optionalNonNegativeInteger("sectionDelayMs", options.sectionDelayMs);
  optionalNonNegativeInteger("interactionDelayMs", options.interactionDelayMs);
  optionalNonNegativeInteger("clickZoomDurationMs", options.clickZoomDurationMs);
  optionalNonNegativeInteger("keepRuns", options.keepRuns);
  optionalPositiveNumber("clickZoomScale", options.clickZoomScale);

  if (options.baseUrl) {
    try {
      const parsed = new URL(options.baseUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("invalid protocol");
    } catch {
      throw new CodeToVidError("baseUrl must be a valid HTTP or HTTPS URL.", "INVALID_CONFIG");
    }
  }

  if (options.messagePosition && !["top", "center", "bottom"].includes(options.messagePosition)) {
    throw new CodeToVidError("messagePosition must be one of: top, center, bottom.", "INVALID_CONFIG");
  }

  if (options.videoStyle && !isVideoStylePreset(options.videoStyle)) {
    throw new CodeToVidError("videoStyle must be one of: clean-product-demo, fast-launch-video, social-short, calm-walkthrough, high-energy-demo.", "INVALID_CONFIG");
  }

  if (options.transitionEffect && !["none", "fade"].includes(options.transitionEffect)) {
    throw new CodeToVidError("transitionEffect must be one of: none, fade.", "INVALID_CONFIG");
  }

  return options;
}

export function isVideoStylePreset(value: string): value is VideoStylePreset {
  return Object.hasOwn(VIDEO_STYLE_PRESETS, value);
}

function positiveInteger(name: string, value: unknown): void {
  if (!Number.isInteger(value) || Number(value) <= 0) {
    throw new CodeToVidError(`${name} must be a positive integer.`, "INVALID_CONFIG");
  }
}

function optionalPositiveInteger(name: string, value: unknown): void {
  if (value === undefined) return;
  positiveInteger(name, value);
}

function optionalNonNegativeInteger(name: string, value: unknown): void {
  if (value === undefined) return;
  if (!Number.isInteger(value) || Number(value) < 0) {
    throw new CodeToVidError(`${name} must be a non-negative integer.`, "INVALID_CONFIG");
  }
}

function optionalPositiveNumber(name: string, value: unknown): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new CodeToVidError(`${name} must be a positive number.`, "INVALID_CONFIG");
  }
}
