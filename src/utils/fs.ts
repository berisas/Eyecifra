import { constants } from "node:fs";
import { access, cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function readJson<T = unknown>(filePath: string): Promise<T | undefined> {
  if (!(await exists(filePath))) return undefined;
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export async function ensureDir(dirPath: string): Promise<void> {
  await mkdir(dirPath, { recursive: true });
}

export async function writeJson(filePath: string, data: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export async function listFiles(root: string, options: { exclude?: string[]; maxFiles?: number; maxFileBytes?: number } = {}): Promise<string[]> {
  const exclude = new Set([...(options.exclude ?? []), "node_modules", ".git", "dist", "build", ".next", "codetovid-output"]);
  const maxFiles = options.maxFiles ?? 2000;
  const maxFileBytes = options.maxFileBytes ?? 1_000_000;
  const output: string[] = [];

  async function walk(dir: string): Promise<void> {
    if (output.length >= maxFiles) return;
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (output.length >= maxFiles) return;
      if (exclude.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const info = await stat(fullPath).catch(() => undefined);
        if (!info || info.size <= maxFileBytes) output.push(fullPath);
      }
    }
  }

  await walk(root);
  return output;
}

export async function copyDirectory(source: string, destination: string): Promise<void> {
  await rm(destination, { recursive: true, force: true });
  await cp(source, destination, { recursive: true });
}

export async function isDirectory(filePath: string): Promise<boolean> {
  try {
    return (await stat(filePath)).isDirectory();
  } catch {
    return false;
  }
}
