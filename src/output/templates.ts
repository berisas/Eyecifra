import path from "node:path";
import type { FeatureInfo, RunReport } from "../core/types.js";

export function markdownForReport(report: RunReport): string {
  const confirmed = report.browser.confirmedFeatures;
  const unverified = report.project.detectedFeatures.filter((feature) => !confirmed.some((item) => item.id === feature.id));

  return [
    "# Project Feature Report",
    "",
    "## Contents",
    "- [Summary](#summary)",
    "- [Project Metadata](#project-metadata)",
    "- [How CodeToVideo Ran This Project](#how-codetovid-ran-this-project)",
    "- [Confirmed Features](#confirmed-features)",
    "- [Detected But Not Verified](#detected-but-not-verified)",
    "- [Routes And Pages](#routes-and-pages)",
    "- [Components](#components)",
    "- [Forms And Inputs](#forms-and-inputs)",
    "- [Browser Walkthrough](#browser-walkthrough)",
    "- [Screenshots](#screenshots)",
    "- [Videos](#videos)",
    "- [Site Summary For Editing](#site-summary-for-editing)",
    "- [Video Plan](#video-plan)",
    "- [Errors And Warnings](#errors-and-warnings)",
    "- [Reproduction Commands](#reproduction-commands)",
    "",
    "## Summary",
    summary(report),
    "",
    "## Project Metadata",
    `- Project name: ${report.project.projectName}`,
    `- Framework: ${report.project.framework.name} (${Math.round(report.project.framework.confidence * 100)}% confidence)`,
    `- Package manager: ${report.project.packageManager ?? "unknown"}`,
    `- Start command: ${report.run.startCommand ?? "not run"}`,
    `- Base URL: ${report.run.baseUrl ?? "not available"}`,
    `- Duration: ${Math.round(report.durationMs / 1000)}s`,
    `- Environment: ${report.environment.os}, Node ${report.environment.node}`,
    "",
    "## How CodeToVideo Ran This Project",
    ...report.run.logs.slice(0, 8).map((line) => `- ${oneLine(line)}`),
    report.run.logs.length === 0 ? "- No runtime logs were captured." : "",
    "",
    "## Confirmed Features",
    sectionForFeatures(confirmed, "No features were confirmed by browser exploration."),
    "",
    "## Detected But Not Verified",
    sectionForFeatures(unverified, "No unverified static features remain."),
    "",
    "## Routes And Pages",
    ...report.project.routes.map((route) => `- \`${route.path}\`${route.file ? ` from \`${route.file}\`` : ""}${route.title ? ` - ${route.title}` : ""}`),
    report.project.routes.length === 0 ? "- No routes detected." : "",
    "",
    "## Components",
    ...report.project.components.slice(0, 80).map((component) => `- ${component.name} (${component.kind}) - \`${component.file}\``),
    report.project.components.length === 0 ? "- No React components detected." : "",
    "",
    "## Forms And Inputs",
    ...report.project.forms.map((form) => `- ${form.label}${form.file ? ` in \`${form.file}\`` : ""}: ${form.fields.length ? form.fields.join(", ") : "fields detected"}`),
    report.project.forms.length === 0 ? "- No forms detected." : "",
    "",
    "## Browser Walkthrough",
    ...report.browser.actions.map((action) => `- ${action.timestamp}: ${action.type}${action.target ? ` ${action.target}` : ""}${action.url ? ` ${action.url}` : ""} - ${action.success ? "success" : `skipped/failed (${action.error ?? "unknown"})`}`),
    report.browser.actions.length === 0 ? "- Browser exploration did not run." : "",
    "",
    "## Screenshots",
    ...report.browser.screenshots.map((screenshot) => `- \`${relativeOutputPath(report, screenshot)}\``),
    report.browser.screenshots.length === 0 ? "- No screenshots generated." : "",
    "",
    "## Videos",
    ...report.browser.videos.map((video) => `- \`${relativeOutputPath(report, video)}\``),
    report.browser.videos.length === 0 ? "- No video generated." : "",
    "",
    "## Site Summary For Editing",
    report.output.siteSummaryMarkdownPath ? `- \`${relativeOutputPath(report, report.output.siteSummaryMarkdownPath)}\`` : "- No site summary generated because browser exploration did not collect page text.",
    "",
    "## Video Plan",
    report.output.videoPlanPath ? `- \`${relativeOutputPath(report, report.output.videoPlanPath)}\`` : "- No video plan generated because browser exploration did not collect enough page context.",
    "",
    "## Errors And Warnings",
    ...[...report.project.warnings, ...report.run.errors].map((warning) => `- ${oneLine(warning)}`),
    report.project.warnings.length + report.run.errors.length === 0 ? "- No errors or warnings." : "",
    "",
    "## Reproduction Commands",
    "```bash",
    report.run.installCommand ? `${report.run.installCommand}` : "# install skipped",
    report.run.startCommand ? `${report.run.startCommand}` : "# start skipped",
    "```",
    ""
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function summary(report: RunReport): string {
  const framework = report.project.framework.name;
  if (report.run.succeeded && report.browser.visitedUrls.length > 0) {
    return `CodeToVideo analyzed this project as \`${framework}\`, opened ${report.browser.visitedUrls.length} page(s), saved ${report.browser.screenshots.length} screenshot(s), and generated a structured Markdown/JSON report.`;
  }
  return `CodeToVideo analyzed this project as \`${framework}\` using static analysis. Runtime execution did not fully complete, so the report includes detected features and failure details.`;
}

function sectionForFeatures(features: FeatureInfo[], empty: string): string {
  if (features.length === 0) return empty;
  return features
    .map((feature) => {
      const lines = [`### ${feature.title}`, "", feature.description, "", "Evidence:"];
      if (feature.route) lines.push(`- Route: \`${feature.route}\``);
      for (const file of feature.files ?? []) lines.push(`- Source file: \`${file}\``);
      lines.push(`- Source: ${feature.source}`);
      lines.push(`- Confidence: ${Math.round(feature.confidence * 100)}%`);
      return lines.join("\n");
    })
    .join("\n\n");
}

function relativeOutputPath(report: RunReport, filePath: string): string {
  const base = report.output.jsonReportPath ? path.dirname(report.output.jsonReportPath) : process.cwd();
  return path.relative(base, filePath).replace(/\\/g, "/");
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
