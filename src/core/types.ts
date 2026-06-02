export type FrameworkName =
  | "vite-react"
  | "next"
  | "create-react-app"
  | "react"
  | "static-html"
  | "express"
  | "unknown";

export type PackageManager = "npm" | "yarn" | "pnpm" | "bun";
export type VideoStylePreset =
  | "clean-product-demo"
  | "fast-launch-video"
  | "social-short"
  | "calm-walkthrough"
  | "high-energy-demo";

export interface FrameworkInfo {
  name: FrameworkName;
  confidence: number;
  evidence: string[];
}

export interface RouteInfo {
  path: string;
  source: "file" | "package" | "code" | "browser";
  file?: string;
  title?: string;
}

export interface ComponentInfo {
  name: string;
  file: string;
  kind: "component" | "page" | "layout" | "unknown";
}

export interface FormInfo {
  id: string;
  label: string;
  file?: string;
  route?: string;
  fields: string[];
}

export interface EnvHint {
  name: string;
  sourceFile: string;
  required: boolean;
}

export interface FeatureInfo {
  id: string;
  title: string;
  description: string;
  source: "static" | "runtime" | "browser" | "manual-config";
  confidence: number;
  files?: string[];
  route?: string;
  status: "detected" | "confirmed" | "unverified" | "failed";
}

export interface ProjectAnalysis {
  projectRoot: string;
  projectName: string;
  framework: FrameworkInfo;
  packageManager?: PackageManager;
  scripts: Record<string, string>;
  routes: RouteInfo[];
  components: ComponentInfo[];
  forms: FormInfo[];
  detectedFeatures: FeatureInfo[];
  envHints: EnvHint[];
  warnings: string[];
}

export interface BrowserAction {
  type: "goto" | "click" | "fill" | "press" | "wait" | "screenshot";
  target?: string;
  value?: string;
  url?: string;
  success: boolean;
  error?: string;
  timestamp: string;
}

export interface PageTextSummary {
  url: string;
  title: string;
  headings: string[];
  sections: Array<{ label: string; text: string }>;
  links: Array<{ text: string; href: string }>;
  buttons: string[];
  fields: Array<{ label: string; type: string }>;
  visibleText: string;
}

export interface VideoPlan {
  title: string;
  objective: string;
  introCaption: string;
  outroCaption: string;
  prioritizedPages: Array<{
    url: string;
    title: string;
    reason: string;
    caption: string;
    priority: number;
  }>;
  sectionCallouts: Array<{
    pageUrl: string;
    label: string;
    caption: string;
    priority: number;
  }>;
  clickTargets: Array<{
    label: string;
    reason: string;
    priority: number;
  }>;
  skipHints: string[];
}

export interface RunReport {
  schemaVersion: 1;
  version: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  environment: {
    os: string;
    arch: string;
    node: string;
  };
  project: ProjectAnalysis;
  run: {
    installCommand?: string;
    startCommand?: string;
    baseUrl?: string;
    port?: number;
    succeeded: boolean;
    logs: string[];
    errors: string[];
  };
  browser: {
    visitedUrls: string[];
    actions: BrowserAction[];
    screenshots: string[];
    videos: string[];
    confirmedFeatures: FeatureInfo[];
    pageSummaries: PageTextSummary[];
    videoPlan?: VideoPlan;
  };
  output: {
    featuresMarkdownPath?: string;
    siteSummaryMarkdownPath?: string;
    videoPlanPath?: string;
    jsonReportPath?: string;
    finalVideoPath?: string;
  };
}

export interface DemoCredentials {
  email?: string;
  username?: string;
  password?: string;
}

export interface CodeToVidConfig {
  installCommand?: string;
  startCommand?: string;
  baseUrl?: string;
  port?: number;
  maxPages?: number;
  maxActions?: number;
  headless?: boolean;
  recordVideo?: boolean;
  videoStyle?: VideoStylePreset;
  autoMessages?: boolean;
  messagePosition?: "top" | "center" | "bottom";
  transitionDelayMs?: number;
  sectionDelayMs?: number;
  interactionDelayMs?: number;
  transitionEffect?: "none" | "fade";
  clickHighlight?: boolean;
  clickZoom?: boolean;
  clickZoomScale?: number;
  clickZoomDurationMs?: number;
  browserActions?: boolean;
  formFilling?: boolean;
  keepRuns?: number;
  env?: Record<string, string>;
  demoCredentials?: DemoCredentials;
  excludePaths?: string[];
  outputRoot?: string;
}

export interface CliOptions extends CodeToVidConfig {
  command: "full" | "analyze" | "run" | "record" | "init" | "doctor";
  projectPath: string;
  yes: boolean;
  noInstall: boolean;
  noVideo: boolean;
  noMarkdown: boolean;
  markdown: boolean;
  video: boolean;
  configPath?: string;
  debug: boolean;
  dryRun?: boolean;
  json?: boolean;
  quiet?: boolean;
  timeoutSeconds: number;
  outputRoot?: string;
}

export interface CommandSpec {
  command: string;
  args: string[];
  display: string;
}

export interface AppRunResult {
  baseUrl?: string;
  port?: number;
  logs: string[];
  errors: string[];
  processId?: number;
}

export interface BrowserRunResult {
  visitedUrls: string[];
  actions: BrowserAction[];
  screenshots: string[];
  videos: string[];
  confirmedFeatures: FeatureInfo[];
  pageSummaries: PageTextSummary[];
  videoPlan?: VideoPlan;
}

export interface OutputPaths {
  root: string;
  screenshotsDir: string;
  rawVideoDir: string;
  latestDir: string;
  featuresMarkdownPath: string;
  siteSummaryMarkdownPath: string;
  videoPlanPath: string;
  jsonReportPath: string;
  finalVideoPath: string;
}
