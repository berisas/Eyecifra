import path from "node:path";
import { createHash } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import type { OutputPaths } from "../core/types.js";
import { copyDirectory, ensureDir } from "../utils/fs.js";
import { timestampForPath } from "../utils/time.js";

export async function createOutputPaths(projectRoot: string, outputRoot?: string): Promise<OutputPaths> {
  const outputs = outputPathsFor(projectRoot, outputRoot);
  await ensureDir(outputs.screenshotsDir);
  await ensureDir(outputs.rawVideoDir);
  return outputs;
}

export function previewOutputPaths(projectRoot: string, outputRoot?: string): OutputPaths {
  return outputPathsFor(projectRoot, outputRoot);
}

function outputPathsFor(projectRoot: string, outputRoot?: string): OutputPaths {
  const base = outputRoot ? path.resolve(outputRoot) : path.join(path.dirname(projectRoot), "codetovidOutputs");
  const projectOutputRoot = path.join(base, projectOutputFolderName(projectRoot));
  const root = path.join(projectOutputRoot, timestampForPath());
  const latestDir = path.join(projectOutputRoot, "latest");
  const screenshotsDir = path.join(root, "screenshots");
  const rawVideoDir = path.join(root, "videos", "raw");
  const finalVideoPath = path.join(root, "videos", "final-demo.webm");

  return {
    root,
    latestDir,
    screenshotsDir,
    rawVideoDir,
    featuresMarkdownPath: path.join(root, "FEATURES.md"),
    siteSummaryMarkdownPath: path.join(root, "SITE_SUMMARY.md"),
    videoPlanPath: path.join(root, "VIDEO_PLAN.json"),
    jsonReportPath: path.join(root, "RUN_REPORT.json"),
    finalVideoPath
  };
}

export async function updateLatestOutput(outputs: OutputPaths, keepRuns = 1): Promise<void> {
  await copyDirectory(outputs.root, outputs.latestDir);
  await deleteOlderRuns(outputs, keepRuns);
}

function projectOutputFolderName(projectRoot: string): string {
  const baseName = path.basename(projectRoot) || "project";
  const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  const hash = createHash("sha1").update(path.resolve(projectRoot).toLowerCase()).digest("hex").slice(0, 8);
  return `${slug}-${hash}`;
}

async function deleteOlderRuns(outputs: OutputPaths, keepRuns: number): Promise<void> {
  if (keepRuns <= 0) return;

  const projectOutputRoot = path.dirname(outputs.root);
  const currentRunName = path.basename(outputs.root);
  const entries = await readdir(projectOutputRoot, { withFileTypes: true }).catch(() => []);
  const timestampedRunNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => name !== "latest" && /^\d{4}-\d{2}-\d{2}T/.test(name))
    .sort()
    .reverse();

  const runsToDelete = timestampedRunNames.slice(keepRuns);

  await Promise.all(
    runsToDelete.map((name) => rm(path.join(projectOutputRoot, name), { recursive: true, force: true }))
  );
}
