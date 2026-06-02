import { mkdir, readdir, copyFile } from "node:fs/promises";
import path from "node:path";
import type { BrowserContext } from "playwright";
import { ensureDir, exists } from "../utils/fs.js";

export async function collectRecordedVideos(context: BrowserContext, rawVideoDir: string, finalVideoPath: string): Promise<string[]> {
  await ensureDir(rawVideoDir);
  await context.close();

  const files = (await readdir(rawVideoDir).catch(() => []))
    .filter((file) => file.endsWith(".webm"))
    .map((file) => path.join(rawVideoDir, file));

  if (files[0]) {
    await mkdir(path.dirname(finalVideoPath), { recursive: true });
    await copyFile(files[0], finalVideoPath);
  }

  return (await exists(finalVideoPath)) ? [...files, finalVideoPath] : files;
}
