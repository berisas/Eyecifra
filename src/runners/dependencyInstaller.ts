import type { CommandSpec } from "../core/types.js";
import { spawnShell } from "../utils/shell.js";
import { redactSecretText } from "../safety/redactor.js";

export interface InstallResult {
  succeeded: boolean;
  logs: string[];
  errors: string[];
}

export async function installDependencies(projectRoot: string, command: CommandSpec | undefined, timeoutMs: number, env?: Record<string, string>): Promise<InstallResult> {
  if (!command) return { succeeded: true, logs: ["Dependency installation skipped."], errors: [] };
  return runOneShot(projectRoot, command.display, timeoutMs, env);
}

function runOneShot(cwd: string, commandLine: string, timeoutMs: number, env?: Record<string, string>): Promise<InstallResult> {
  return new Promise((resolve) => {
    const logs: string[] = [];
    const errors: string[] = [];
    const child = spawnShell(commandLine, cwd, env);
    const timer = setTimeout(() => {
      errors.push(`Command timed out after ${Math.round(timeoutMs / 1000)}s.`);
      child.kill("SIGTERM");
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => logs.push(redactSecretText(chunk.toString())));
    child.stderr.on("data", (chunk: Buffer) => errors.push(redactSecretText(chunk.toString())));
    child.on("error", (error) => errors.push(error.message));
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ succeeded: code === 0, logs, errors });
    });
  });
}
