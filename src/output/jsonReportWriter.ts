import type { RunReport } from "../core/types.js";
import { redactData } from "../safety/redactor.js";
import { writeJson } from "../utils/fs.js";

export async function writeJsonReport(report: RunReport, filePath: string): Promise<void> {
  await writeJson(filePath, redactData(report));
}
