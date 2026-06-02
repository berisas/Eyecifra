import path from "node:path";
import os from "node:os";
import { analyzeComponents, analyzeForms } from "../analyzers/componentAnalyzer.js";
import { analyzeEnv } from "../analyzers/envAnalyzer.js";
import { detectFramework } from "../analyzers/frameworkDetector.js";
import { detectPackageManager, readPackageJson } from "../analyzers/packageAnalyzer.js";
import { analyzeRoutes } from "../analyzers/routeAnalyzer.js";
import { extractStaticFeatures } from "../analyzers/staticFeatureExtractor.js";
import { exploreApp } from "../browser/explorer.js";
import { loadConfig, mergeOptionsWithConfig } from "./config.js";
import { errorMessage } from "./errors.js";
import type { BrowserRunResult, CliOptions, ProjectAnalysis, RunReport } from "./types.js";
import { writeJsonReport } from "../output/jsonReportWriter.js";
import { writeMarkdownReport } from "../output/markdownWriter.js";
import { writeSiteSummary } from "../output/siteSummaryWriter.js";
import { writeVideoPlan } from "../output/videoPlanWriter.js";
import { createOutputPaths, previewOutputPaths, updateLatestOutput } from "../output/outputManager.js";
import { resolveInstallCommand, resolveStartCommand } from "../runners/commandResolver.js";
import { installDependencies } from "../runners/dependencyInstaller.js";
import { startApp } from "../runners/appRunner.js";
import { waitForUrl } from "../runners/portWaiter.js";
import { validateProjectRoot } from "../safety/pathGuards.js";
import { exists } from "../utils/fs.js";
import { nowIso } from "../utils/time.js";
import type { Logger } from "../utils/logger.js";

const VERSION = "0.1.0";

export interface DryRunPlan {
  version: string;
  projectRoot: string;
  projectName: string;
  command: CliOptions["command"];
  framework: ProjectAnalysis["framework"];
  packageManager?: ProjectAnalysis["packageManager"];
  installCommand?: string;
  startCommand?: string;
  baseUrl?: string;
  outputRoot: string;
  featuresMarkdownPath?: string;
  jsonReportPath?: string;
  finalVideoPath?: string;
  browserPlan: {
    willInstall: boolean;
    willStart: boolean;
    willExplore: boolean;
    recordVideo: boolean;
    browserActions: boolean;
    formFilling: boolean;
    maxPages: number;
    maxActions: number;
    videoStyle?: string;
  };
  warnings: string[];
}

export async function analyzeProject(projectRoot: string, options: Pick<CliOptions, "excludePaths"> = {}): Promise<ProjectAnalysis> {
  const pkg = await readPackageJson(projectRoot);
  const framework = await detectFramework(projectRoot, pkg);
  const packageManager = await detectPackageManager(projectRoot);
  const routes = await analyzeRoutes(projectRoot, options.excludePaths);
  const components = await analyzeComponents(projectRoot, options.excludePaths);
  const forms = await analyzeForms(projectRoot, options.excludePaths);
  const envHints = await analyzeEnv(projectRoot, options.excludePaths);
  const detectedFeatures = await extractStaticFeatures({ projectRoot, routes, components, forms, excludePaths: options.excludePaths });
  const warnings: string[] = [];

  if (envHints.length > 0) warnings.push(`${envHints.length} environment variable reference(s) detected. Secret values were not read.`);
  if (framework.name === "unknown") warnings.push("Framework could not be confidently detected.");

  return {
    projectRoot,
    projectName: pkg?.name ?? path.basename(projectRoot),
    framework,
    packageManager,
    scripts: pkg?.scripts ?? {},
    routes,
    components,
    forms,
    detectedFeatures,
    envHints,
    warnings
  };
}

export async function runPipeline(rawOptions: CliOptions, logger: Logger): Promise<RunReport> {
  const startedAtMs = Date.now();
  const startedAt = nowIso();
  const projectRoot = await validateProjectRoot(rawOptions.projectPath);
  const config = await loadConfig(projectRoot, rawOptions.configPath);
  const options = mergeOptionsWithConfig({ ...rawOptions, projectPath: projectRoot }, config);
  const outputs = await createOutputPaths(projectRoot, options.outputRoot);

  logger.info(`Analyzing ${projectRoot}`);
  const analysis = await analyzeProject(projectRoot, { excludePaths: options.excludePaths });
  const hasPackageJson = await exists(path.join(projectRoot, "package.json"));
  const resolvedInstallCommand = hasPackageJson || options.installCommand ? resolveInstallCommand(analysis.packageManager ?? "npm", options) : undefined;
  const installCommand = resolvedInstallCommand && shouldRunInstall(resolvedInstallCommand.display, options)
    ? resolvedInstallCommand
    : undefined;
  let startCommandDisplay: string | undefined;
  const runLogs: string[] = [];
  const runErrors: string[] = [];
  let baseUrl = options.baseUrl;
  let port = options.port;
  let runtimeSucceeded = false;
  let browserResult: BrowserRunResult = emptyBrowserResult();
  const useExistingBaseUrl = Boolean(options.baseUrl) && options.command !== "run";
  if (options.baseUrl && !isLocalUrl(options.baseUrl)) {
    const warning = `Base URL is not local: ${options.baseUrl}. Avoid running browser actions against production or shared environments.`;
    analysis.warnings.push(warning);
    logger.warn(warning);
  }

  if (options.command === "analyze") {
    logger.info("Analysis-only mode selected; skipping runtime steps.");
  } else if (useExistingBaseUrl && baseUrl) {
    logger.info(`Using existing app URL: ${baseUrl}`);
    runLogs.push(`Using existing app URL: ${baseUrl}`);
    runtimeSucceeded = await waitForUrl(baseUrl, options.timeoutSeconds * 1000);
    if (!runtimeSucceeded) {
      runErrors.push(`Existing app URL was not reachable before timeout: ${baseUrl}`);
    } else if (options.command !== "run") {
      logger.info(`Exploring ${baseUrl}`);
      browserResult = await exploreApp(baseUrl, analysis, outputs, options).catch((error: unknown) => {
        runErrors.push(`Browser exploration failed: ${errorMessage(error)}`);
        return emptyBrowserResult();
      });
    }
  } else {
    if (resolvedInstallCommand && !installCommand) {
      const message = `Dependency installation skipped. Pass --yes to allow inferred install command: ${resolvedInstallCommand.display}`;
      runLogs.push(message);
      logger.warn(message);
    }
    logger.info(installCommand ? `Installing dependencies with: ${installCommand.display}` : "Skipping dependency installation.");
    const install = await installDependencies(projectRoot, installCommand, options.timeoutSeconds * 1000, options.env);
    runLogs.push(...install.logs);
    runErrors.push(...install.errors);

    if (!install.succeeded) {
      runErrors.push("Dependency installation failed.");
    } else {
      try {
        const startCommand = await resolveStartCommand(projectRoot, analysis.packageManager ?? "npm", analysis.scripts, analysis.framework, options);
        startCommandDisplay = startCommand.display;

        logger.info(`Starting app with: ${startCommand.display}`);
        const running = await startApp(projectRoot, startCommand, analysis.framework, options);
        baseUrl = running.result.baseUrl;
        port = running.result.port;
        runLogs.push(...running.result.logs);
        runErrors.push(...running.result.errors);
        runtimeSucceeded = Boolean(baseUrl);

        if (runtimeSucceeded && baseUrl && options.command !== "run") {
          logger.info(`Exploring ${baseUrl}`);
          browserResult = await exploreApp(baseUrl, analysis, outputs, options).catch((error: unknown) => {
            runErrors.push(`Browser exploration failed: ${errorMessage(error)}`);
            return emptyBrowserResult();
          });
        }

        await running.stop();
      } catch (error) {
        runErrors.push(errorMessage(error));
      }
    }
  }

  const report: RunReport = {
    schemaVersion: 1,
    version: VERSION,
    startedAt,
    finishedAt: nowIso(),
    durationMs: Date.now() - startedAtMs,
    environment: {
      os: `${os.platform()} ${os.release()}`,
      arch: os.arch(),
      node: process.version
    },
    project: analysis,
    run: {
      installCommand: useExistingBaseUrl ? undefined : installCommand?.display,
      startCommand: startCommandDisplay,
      baseUrl,
      port,
      succeeded: runtimeSucceeded || options.command === "analyze",
      logs: runLogs,
      errors: runErrors
    },
    browser: browserResult,
    output: {
      featuresMarkdownPath: options.noMarkdown ? undefined : outputs.featuresMarkdownPath,
      siteSummaryMarkdownPath: browserResult.pageSummaries.length > 0 ? outputs.siteSummaryMarkdownPath : undefined,
      videoPlanPath: browserResult.videoPlan ? outputs.videoPlanPath : undefined,
      jsonReportPath: outputs.jsonReportPath,
      finalVideoPath: browserResult.videos.includes(outputs.finalVideoPath) ? outputs.finalVideoPath : undefined
    }
  };

  await writeJsonReport(report, outputs.jsonReportPath);
  if (!options.noMarkdown) await writeMarkdownReport(report, outputs.featuresMarkdownPath);
  if (report.output.siteSummaryMarkdownPath) await writeSiteSummary(report, outputs.siteSummaryMarkdownPath);
  if (report.output.videoPlanPath && browserResult.videoPlan) await writeVideoPlan(browserResult.videoPlan, outputs.videoPlanPath);
  await updateLatestOutput(outputs, options.keepRuns);

  return report;
}

function isLocalUrl(value: string): boolean {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return false;
  }
}

export async function createDryRunPlan(rawOptions: CliOptions): Promise<DryRunPlan> {
  const projectRoot = await validateProjectRoot(rawOptions.projectPath);
  const config = await loadConfig(projectRoot, rawOptions.configPath);
  const options = mergeOptionsWithConfig({ ...rawOptions, projectPath: projectRoot }, config);
  const analysis = await analyzeProject(projectRoot, { excludePaths: options.excludePaths });
  const warnings = [...analysis.warnings];
  if (options.baseUrl && !isLocalUrl(options.baseUrl)) {
    warnings.push(`Base URL is not local: ${options.baseUrl}. Avoid running browser actions against production or shared environments.`);
  }
  const outputs = previewOutputPaths(projectRoot, options.outputRoot);
  const hasPackageJson = await exists(path.join(projectRoot, "package.json"));
  const useExistingBaseUrl = Boolean(options.baseUrl) && options.command !== "run";
  const installCommand = !useExistingBaseUrl && (hasPackageJson || options.installCommand)
    ? resolveInstallCommand(analysis.packageManager ?? "npm", options)
    : undefined;
  let startCommand: string | undefined;

  if (options.command !== "analyze" && !useExistingBaseUrl) {
    try {
      startCommand = (await resolveStartCommand(projectRoot, analysis.packageManager ?? "npm", analysis.scripts, analysis.framework, options)).display;
    } catch (error) {
      warnings.push(errorMessage(error));
    }
  }

  const willExplore = options.command !== "analyze" && options.command !== "run";
  return {
    version: VERSION,
    projectRoot,
    projectName: analysis.projectName,
    command: options.command,
    framework: analysis.framework,
    packageManager: analysis.packageManager,
    installCommand: installCommand?.display,
    startCommand,
    baseUrl: options.baseUrl,
    outputRoot: outputs.root,
    featuresMarkdownPath: options.noMarkdown ? undefined : outputs.featuresMarkdownPath,
    jsonReportPath: outputs.jsonReportPath,
    finalVideoPath: options.recordVideo === false ? undefined : outputs.finalVideoPath,
    browserPlan: {
      willInstall: Boolean(installCommand && shouldRunInstall(installCommand.display, options)),
      willStart: options.command !== "analyze" && !useExistingBaseUrl && Boolean(startCommand),
      willExplore,
      recordVideo: options.recordVideo !== false,
      browserActions: options.browserActions !== false,
      formFilling: options.formFilling !== false,
      maxPages: options.maxPages ?? 20,
      maxActions: options.maxActions ?? 80,
      videoStyle: options.videoStyle
    },
    warnings
  };
}

function shouldRunInstall(display: string, options: CliOptions): boolean {
  if (options.noInstall) return false;
  if (options.installCommand) return true;
  if (options.yes) return true;
  return !/\b(?:npm|pnpm|yarn|bun)\s+(?:install|i)\b/.test(display);
}

function emptyBrowserResult(): BrowserRunResult {
  return {
    visitedUrls: [],
    actions: [],
    screenshots: [],
    videos: [],
    confirmedFeatures: [],
    pageSummaries: [],
    videoPlan: undefined
  };
}
