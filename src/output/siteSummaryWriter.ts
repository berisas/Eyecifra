import path from "node:path";
import { writeFile } from "node:fs/promises";
import type { RunReport } from "../core/types.js";
import { redactData } from "../safety/redactor.js";
import { ensureDir } from "../utils/fs.js";

export async function writeSiteSummary(report: RunReport, filePath: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, siteSummaryMarkdown(redactData(report)), "utf8");
}

function siteSummaryMarkdown(report: RunReport): string {
  const summaries = report.browser.pageSummaries;
  const featureNames = [
    ...report.browser.confirmedFeatures.map((feature) => feature.title),
    ...report.project.detectedFeatures.map((feature) => feature.title)
  ];
  const uniqueFeatures = [...new Set(featureNames)].slice(0, 20);

  return [
    "# Site Summary For Video Editing",
    "",
    "## Editing Purpose",
    "Use this file as context for deciding what the recorded website is about, which pages matter, and where video edits, captions, cuts, zooms, and callouts should happen.",
    "",
    "## Project Overview",
    `- Project: ${report.project.projectName}`,
    `- Framework: ${report.project.framework.name}`,
    `- Pages visited: ${report.browser.visitedUrls.length}`,
    `- Screenshots: ${report.browser.screenshots.length}`,
    `- Video: ${report.output.finalVideoPath ? "generated" : "not generated"}`,
    "",
    "## Likely Product Story",
    productStory(report, uniqueFeatures),
    "",
    "## Editing Cues",
    ...editingCues(report),
    "",
    "## Feature Signals",
    ...(uniqueFeatures.length ? uniqueFeatures.map((feature) => `- ${feature}`) : ["- No feature signals were detected."]),
    "",
    "## Page Summaries",
    ...(summaries.length ? summaries.flatMap((summary, index) => pageSummaryLines(summary, index + 1)) : ["- Browser exploration did not collect page summaries."]),
    "",
    "## Suggested Video Structure",
    ...suggestedStructure(report),
    ""
  ].join("\n");
}

function productStory(report: RunReport, featureNames: string[]): string {
  if (featureNames.length > 0) {
    return `${report.project.projectName} appears to be a ${report.project.framework.name} app with these main product areas: ${featureNames.slice(0, 6).join(", ")}.`;
  }

  const firstPage = report.browser.pageSummaries[0];
  const headings = firstPage?.headings.slice(0, 4).join(", ");
  if (headings) return `${report.project.projectName} appears to focus on: ${headings}.`;
  return `${report.project.projectName} was analyzed, but the browser did not collect enough visible text to infer a strong product story.`;
}

function editingCues(report: RunReport): string[] {
  const lines = [
    "- Open with the project name and first visible page heading.",
    "- Use route changes and section changes as natural cut points.",
    "- Use clicked button labels as short captions.",
    "- Zoom or call out form fields only when they explain a real workflow.",
    "- Skip destructive or failed actions unless showing safety behavior is the point."
  ];

  const failed = report.browser.actions.filter((action) => !action.success).length;
  if (failed > 0) lines.push(`- ${failed} browser action(s) failed or were skipped; avoid making those the main story unless troubleshooting.`);
  if (report.project.forms.length > 0) lines.push("- Forms were detected; show them as workflow steps, not random typing.");
  return lines;
}

function pageSummaryLines(summary: RunReport["browser"]["pageSummaries"][number], index: number): string[] {
  return [
    `### ${index}. ${summary.title || new URL(summary.url).pathname || "Untitled page"}`,
    "",
    `- URL: ${summary.url}`,
    `- Headings: ${summary.headings.length ? summary.headings.join(" | ") : "none detected"}`,
    `- Buttons: ${summary.buttons.length ? summary.buttons.join(", ") : "none detected"}`,
    `- Fields: ${summary.fields.length ? summary.fields.map((field) => `${field.label} (${field.type})`).join(", ") : "none detected"}`,
    `- Links: ${summary.links.length ? summary.links.slice(0, 10).map((link) => link.text || link.href).join(", ") : "none detected"}`,
    "",
    "Visible text summary:",
    "",
    trimBlock(summary.visibleText, 900),
    "",
    ...(summary.sections.length
      ? [
          "Sections:",
          "",
          ...summary.sections.map((section) => `- ${section.label}: ${trimInline(section.text, 220)}`),
          ""
        ]
      : [])
  ];
}

function suggestedStructure(report: RunReport): string[] {
  const pages = report.browser.pageSummaries;
  if (pages.length === 0) return ["- Title card", "- Static feature summary", "- Closing card"];

  const lines = ["- Title card with project name."];
  for (const page of pages.slice(0, 6)) {
    const label = page.headings[0] || page.title || new URL(page.url).pathname;
    lines.push(`- Show ${label}; use visible buttons/sections as callouts.`);
  }
  lines.push("- Closing card with generated report and video artifact references.");
  return lines;
}

function trimInline(value: string, maxLength: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
}

function trimBlock(value: string, maxLength: number): string {
  return trimInline(value, maxLength) || "No meaningful visible text collected.";
}
