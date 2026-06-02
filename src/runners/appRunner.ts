import type { ChildProcess } from "node:child_process";
import type { AppRunResult, CliOptions, CommandSpec, FrameworkInfo } from "../core/types.js";
import { spawnShell } from "../utils/shell.js";
import { redactSecretText } from "../safety/redactor.js";
import { findReachableUrl, waitForUrl } from "./portWaiter.js";
import { killProcess, trackProcess } from "./processManager.js";

const URL_PATTERN = /(https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?[^\s]*)/gi;

export interface RunningApp {
  result: AppRunResult;
  child?: ChildProcess;
  stop(): Promise<void>;
}

export async function startApp(
  projectRoot: string,
  command: CommandSpec,
  framework: FrameworkInfo,
  options: CliOptions
): Promise<RunningApp> {
  const logs: string[] = [];
  const errors: string[] = [];
  const child = spawnShell(command.display, projectRoot, options.env);
  trackProcess(child);

  child.stdout.on("data", (chunk: Buffer) => logs.push(redactSecretText(chunk.toString())));
  child.stderr.on("data", (chunk: Buffer) => {
    const text = redactSecretText(chunk.toString());
    if (isBenignServerLog(text)) logs.push(text);
    else errors.push(text);
  });
  child.on("error", (error) => errors.push(error.message));

  try {
    const baseUrl = await resolveBaseUrl(logs, options, framework, options.timeoutSeconds * 1000);
    const succeeded = Boolean(baseUrl);

    return {
      result: {
        baseUrl,
        port: options.port ?? extractPort(baseUrl),
        logs,
        errors: succeeded ? errors : [...errors, "App process started but no reachable local URL was found."],
        processId: child.pid
      },
      child,
      stop: () => killProcess(child)
    };
  } catch (error) {
    await killProcess(child);
    throw error;
  }
}

async function resolveBaseUrl(logs: string[], options: CliOptions, framework: FrameworkInfo, timeoutMs: number): Promise<string | undefined> {
  if (options.baseUrl && (await waitForUrl(options.baseUrl, timeoutMs))) return options.baseUrl;

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fromLogs = logs.flatMap((line) => [...stripAnsi(line).matchAll(URL_PATTERN)].map((match) => normalizeUrl(match[1])));
    for (const url of fromLogs) {
      if (!url) continue;
      if (await waitForUrl(url, 1000)) return url;
    }

    const candidates = defaultUrlCandidates(options, framework);
    const reachable = await findReachableUrl(candidates, 1000);
    if (reachable) return reachable;
  }

  return undefined;
}

function defaultUrlCandidates(options: CliOptions, framework: FrameworkInfo): string[] {
  if (options.port) return [`http://127.0.0.1:${options.port}`, `http://localhost:${options.port}`];
  const ports = framework.name === "next" ? [3000, 3001] : framework.name === "static-html" ? [4173, 8080, 3000] : [5173, 5174, 3000, 4173, 8080];
  return ports.flatMap((port) => [`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url.replace(/[),.]+$/, ""));
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function extractPort(url?: string): number | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.port ? Number(parsed.port) : undefined;
  } catch {
    return undefined;
  }
}

function stripAnsi(value: string): string {
  return value.replace(/\u001b\[[0-9;]*m/g, "");
}

function isBenignServerLog(value: string): boolean {
  return /"\w+\s+[^"]+\s+HTTP\/[\d.]+"\s+\d{3}/.test(value) || /compiled|ready|local:/i.test(stripAnsi(value));
}
