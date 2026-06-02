import path from "node:path";
import type { Page } from "playwright";
import { ensureDir } from "../utils/fs.js";

export async function takeScreenshot(page: Page, screenshotsDir: string, name: string): Promise<string> {
  await ensureDir(screenshotsDir);
  const fileName = `${sanitizeName(name)}.png`;
  const filePath = path.join(screenshotsDir, fileName);
  await page.screenshot({ path: filePath, fullPage: false });
  return filePath;
}

export function sanitizeName(value: string): string {
  const safe = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return safe || "screenshot";
}
