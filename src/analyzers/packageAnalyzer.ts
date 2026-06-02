import path from "node:path";
import type { PackageManager } from "../core/types.js";
import { exists, readJson } from "../utils/fs.js";

export interface PackageJson {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export async function readPackageJson(projectRoot: string): Promise<PackageJson | undefined> {
  return readJson<PackageJson>(path.join(projectRoot, "package.json"));
}

export async function detectPackageManager(projectRoot: string): Promise<PackageManager> {
  if (await exists(path.join(projectRoot, "pnpm-lock.yaml"))) return "pnpm";
  if (await exists(path.join(projectRoot, "yarn.lock"))) return "yarn";
  if ((await exists(path.join(projectRoot, "bun.lockb"))) || (await exists(path.join(projectRoot, "bun.lock")))) return "bun";
  return "npm";
}

export function allDependencies(pkg?: PackageJson): Record<string, string> {
  return { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) };
}
