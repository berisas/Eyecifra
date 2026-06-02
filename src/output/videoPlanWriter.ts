import type { PageTextSummary, ProjectAnalysis, VideoPlan } from "../core/types.js";
import { redactData } from "../safety/redactor.js";
import { writeJson } from "../utils/fs.js";

const IMPORTANT_WORDS = /\b(create|draw|edit|export|save|share|dashboard|settings|profile|project|canvas|search|filter|upload|import|report|analytics|preview|demo)\b/i;
const SKIP_WORDS = /\b(delete|remove|destroy|reset|checkout|payment|pay|purchase|logout)\b/i;

export function createVideoPlan(project: ProjectAnalysis, pageSummaries: PageTextSummary[]): VideoPlan {
  const featureTitles = project.detectedFeatures.map((feature) => feature.title);
  const title = `${project.projectName} walkthrough`;
  const objective = featureTitles.length > 0
    ? `Show the main product areas: ${featureTitles.slice(0, 5).join(", ")}.`
    : "Show the main pages, visible sections, and safe interactions discovered during browser exploration.";

  const prioritizedPages = pageSummaries.map((page, index) => {
    const label = page.headings[0] || page.title || safePath(page.url);
    const score = scoreText(`${label} ${page.visibleText}`) + Math.max(0, 5 - index);
    return {
      url: page.url,
      title: label,
      reason: reasonForText(page.visibleText, "Visible text and headings suggest this page explains the product."),
      caption: captionFor("Page", label),
      priority: score
    };
  }).sort((a, b) => b.priority - a.priority);

  const sectionCallouts = pageSummaries
    .flatMap((page) => page.sections.map((section) => ({
      pageUrl: page.url,
      label: section.label,
      caption: captionFor("Section", section.label),
      priority: scoreText(`${section.label} ${section.text}`)
    })))
    .filter((section) => section.priority > 0 || section.label)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 24);

  const clickTargets = pageSummaries
    .flatMap((page) => page.buttons.map((label) => ({
      label,
      reason: reasonForText(label, "Safe visible control discovered during page scan."),
      priority: SKIP_WORDS.test(label) ? -10 : scoreText(label)
    })))
    .filter((target, index, all) => all.findIndex((item) => item.label === target.label) === index)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 20);

  return redactData({
    title,
    objective,
    introCaption: objective,
    outroCaption: "Demo complete. Review FEATURES.md and SITE_SUMMARY.md for supporting evidence.",
    prioritizedPages,
    sectionCallouts,
    clickTargets,
    skipHints: [
      "Skip destructive, payment, logout, reset, and delete actions.",
      "Prefer pages and sections with clear headings or product workflow language.",
      "Use form filling only when it explains a workflow."
    ]
  });
}

export async function writeVideoPlan(plan: VideoPlan, filePath: string): Promise<void> {
  await writeJson(filePath, redactData(plan));
}

function scoreText(value: string): number {
  const lower = value.toLowerCase();
  let score = 0;
  if (IMPORTANT_WORDS.test(lower)) score += 5;
  if (/\b(start|get started|new|create|export|save|preview)\b/i.test(lower)) score += 3;
  if (/\b(settings|help|about|privacy|terms)\b/i.test(lower)) score -= 1;
  if (SKIP_WORDS.test(lower)) score -= 10;
  return score;
}

function reasonForText(value: string, fallback: string): string {
  const match = value.match(IMPORTANT_WORDS)?.[0];
  return match ? `Contains product workflow language around "${match}".` : fallback;
}

function captionFor(kind: string, label: string): string {
  return `${kind}: ${label}`.replace(/\s+/g, " ").trim();
}

function safePath(url: string): string {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return url;
  }
}
