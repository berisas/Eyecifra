import { readFile } from "node:fs/promises";
import path from "node:path";
import type { EnvHint } from "../core/types.js";
import { listFiles } from "../utils/fs.js";

const ENV_PATTERN = /(?:process\.env\.|import\.meta\.env\.)([A-Z0-9_]+)/g;

export async function analyzeEnv(projectRoot: string, excludePaths: string[] = []): Promise<EnvHint[]> {
  const files = (await listFiles(projectRoot, { exclude: excludePaths })).filter((file) => /\.(tsx?|jsx?|mjs|cjs)$/.test(file));
  const hints = new Map<string, EnvHint>();

  for (const file of files) {
    const text = await readFile(file, "utf8").catch(() => "");
    for (const match of text.matchAll(ENV_PATTERN)) {
      const name = match[1];
      if (!name || name === "NODE_ENV") continue;
      hints.set(`${name}:${file}`, {
        name,
        sourceFile: path.relative(projectRoot, file).replace(/\\/g, "/"),
        required: !/OPTIONAL|PUBLIC|VITE_/i.test(name)
      });
    }
  }

  return [...hints.values()];
}
