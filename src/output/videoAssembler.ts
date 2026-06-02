import { copyFile } from "node:fs/promises";
import path from "node:path";
import { ensureDir, exists } from "../utils/fs.js";

export async function assembleFinalVideo(rawVideos: string[], finalVideoPath: string): Promise<string | undefined> {
  if (await exists(finalVideoPath)) return finalVideoPath;
  const first = rawVideos.find((file) => file.endsWith(".webm"));
  if (!first) return undefined;
  await ensureDir(path.dirname(finalVideoPath));
  await copyFile(first, finalVideoPath);
  return finalVideoPath;
}
