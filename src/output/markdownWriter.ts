import { writeFile } from "node:fs/promises";
import type { RunReport } from "../core/types.js";
import { redactData } from "../safety/redactor.js";
import { ensureDir } from "../utils/fs.js";
import { markdownForReport } from "./templates.js";
import path from "node:path";

export async function writeMarkdownReport(report: RunReport, filePath: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, markdownForReport(redactData(report)), "utf8");
}
