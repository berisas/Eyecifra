import path from "node:path";
import os from "node:os";
import { realpath } from "node:fs/promises";
import { CodeToVidError } from "../core/errors.js";
import { isDirectory } from "../utils/fs.js";

const WINDOWS_DANGEROUS = new Set(["C:\\", "C:\\Windows", "C:\\Program Files", "C:\\Program Files (x86)", "C:\\Users"]);
const POSIX_DANGEROUS = new Set(["/", "/home", "/usr", "/bin", "/etc", "/var", "/System"]);

export async function validateProjectRoot(projectPath: string): Promise<string> {
  const resolved = path.resolve(projectPath);
  const normalized = path.normalize(resolved);
  const real = path.normalize(await realpath(normalized).catch(() => normalized));
  const home = path.normalize(os.homedir());

  if (isNetworkShare(normalized) || isNetworkShare(real)) {
    throw new CodeToVidError(`Refusing to scan network share path: ${normalized}`, "DANGEROUS_PATH");
  }

  if (isBroadPath(normalized, home) || isBroadPath(real, home)) {
    throw new CodeToVidError(`Refusing to scan broad path: ${normalized}`, "DANGEROUS_PATH");
  }

  if (WINDOWS_DANGEROUS.has(normalized) || WINDOWS_DANGEROUS.has(real) || POSIX_DANGEROUS.has(normalized) || POSIX_DANGEROUS.has(real)) {
    throw new CodeToVidError(`Refusing to scan system path: ${normalized}`, "DANGEROUS_PATH");
  }

  if (!(await isDirectory(real))) {
    throw new CodeToVidError(`Project path does not exist or is not a directory: ${normalized}`, "INVALID_PROJECT_PATH");
  }

  return real;
}

function isBroadPath(value: string, home: string): boolean {
  return value === home || value === path.parse(value).root;
}

function isNetworkShare(value: string): boolean {
  return value.startsWith("\\\\") || value.startsWith("//");
}
