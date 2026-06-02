import { spawn, type SpawnOptionsWithoutStdio } from "node:child_process";
import os from "node:os";
import type { CommandSpec } from "../core/types.js";

export function parseCommand(commandLine: string): CommandSpec {
  const parts = commandLine.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((part) => part.replace(/^"|"$/g, "")) ?? [];
  const [command, ...args] = parts;
  if (!command) throw new Error("Command cannot be empty.");
  return { command, args, display: commandLine };
}

export function shellCommand(commandLine: string, cwd: string, env?: Record<string, string>): SpawnOptionsWithoutStdio & { command: string; args: string[] } {
  if (os.platform() === "win32") {
    return {
      command: "cmd.exe",
      args: ["/d", "/s", "/c", commandLine],
      cwd,
      env: { ...process.env, ...env },
      windowsHide: true
    };
  }

  return {
    command: "sh",
    args: ["-c", commandLine],
    cwd,
    env: { ...process.env, ...env }
  };
}

export function spawnShell(commandLine: string, cwd: string, env?: Record<string, string>) {
  const spec = shellCommand(commandLine, cwd, env);
  return spawn(spec.command, spec.args, {
    cwd: spec.cwd,
    env: spec.env,
    windowsHide: spec.windowsHide,
    stdio: ["ignore", "pipe", "pipe"]
  });
}
