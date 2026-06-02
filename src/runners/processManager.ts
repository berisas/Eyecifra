import type { ChildProcess } from "node:child_process";
import { spawn } from "node:child_process";
import os from "node:os";

const tracked = new Set<ChildProcess>();

export function trackProcess(child: ChildProcess): void {
  tracked.add(child);
  child.once("exit", () => tracked.delete(child));
}

export async function killProcess(child?: ChildProcess): Promise<void> {
  if (!child || child.killed) return;
  if (os.platform() === "win32" && child.pid) {
    await taskkill(child.pid);
    return;
  }
  child.kill("SIGTERM");
  await new Promise((resolve) => setTimeout(resolve, 800));
  if (!child.killed) child.kill("SIGKILL");
}

export async function killAllTracked(): Promise<void> {
  await Promise.all([...tracked].map(killProcess));
}

export function installProcessCleanup(): void {
  const cleanup = async (): Promise<void> => {
    await killAllTracked();
  };

  process.once("SIGINT", () => {
    cleanup().finally(() => process.exit(130));
  });
  process.once("SIGTERM", () => {
    cleanup().finally(() => process.exit(143));
  });
  process.once("exit", () => {
    for (const child of tracked) {
      if (!child.killed) child.kill("SIGTERM");
    }
  });
}

function taskkill(pid: number): Promise<void> {
  return new Promise((resolve) => {
    const killer = spawn("taskkill.exe", ["/pid", String(pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore"
    });
    killer.on("close", () => resolve());
    killer.on("error", () => resolve());
  });
}
