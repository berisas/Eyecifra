import path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import type { BrowserAction, BrowserRunResult, CliOptions, FeatureInfo, PageTextSummary, ProjectAnalysis, VideoPlan } from "../core/types.js";
import { CodeToVidError, errorMessage } from "../core/errors.js";
import { nowIso } from "../utils/time.js";
import type { OutputPaths } from "../core/types.js";
import { isDangerousAction, isLikelySafeButton, fakeValueForField } from "./actionPlanner.js";
import { scanPage } from "./pageScanner.js";
import { collectRecordedVideos } from "./recorder.js";
import { takeScreenshot } from "./screenshotter.js";
import { createVideoPlan } from "../output/videoPlanWriter.js";

export async function exploreApp(baseUrl: string, analysis: ProjectAnalysis, outputs: OutputPaths, options: CliOptions): Promise<BrowserRunResult> {
  const actions: BrowserAction[] = [];
  const visitedUrls: string[] = [];
  const screenshots: string[] = [];
  const pageSummaries: PageTextSummary[] = [];
  const confirmedFeatures = new Map<string, FeatureInfo>();
  const recordedSegments = new Set<string>();
  let videoPlan: VideoPlan | undefined;
  const browser = await chromium.launch({ headless: options.headless ?? true }).catch((error: unknown) => {
    const message = errorMessage(error);
    if (/Executable doesn't exist|browserType\.launch|install/i.test(message)) {
      throw new CodeToVidError(
        "Playwright Chromium is not installed. Run `npx playwright install chromium`, then retry CodeToVideo.",
        "PLAYWRIGHT_BROWSER_MISSING"
      );
    }
    throw error;
  });
  let context: BrowserContext | undefined;

  try {
    context = await browser.newContext({
      recordVideo: options.recordVideo === false ? undefined : { dir: outputs.rawVideoDir, size: { width: 1280, height: 720 } },
      viewport: { width: 1280, height: 720 }
    });
    const page = await context.newPage();
    await visit(page, baseUrl, actions, visitedUrls);
    await collectPageSummary(page, pageSummaries);
    videoPlan = createVideoPlan(analysis, pageSummaries);
    await showTransition(page, videoPlan.title, options);
    await showSegmentSubtitle(page, videoPlan.introCaption, "Plan", options);
    await showSegmentSubtitle(page, "Homepage", "Opening page", options);
    screenshots.push(await takeScreenshot(page, outputs.screenshotsDir, "homepage"));
    actions.push({ type: "screenshot", target: "homepage", success: true, timestamp: nowIso() });
    await confirmFeaturesFromPage(page, analysis, confirmedFeatures);
    await recordVisibleSections(page, outputs, actions, screenshots, recordedSegments, "section", options, videoPlan);
    if (options.browserActions !== false) await clickSafeButtons(page, outputs, actions, screenshots, recordedSegments, options, videoPlan);
    if (options.formFilling !== false) await fillSafeFields(page, actions, options);
    await recordVisibleSections(page, outputs, actions, screenshots, recordedSegments, "view", options, videoPlan);

    const internalLinks = await internalLinksFor(page, baseUrl);
    const plannedLinks = sortLinksByPlan(internalLinks, videoPlan);
    for (const link of plannedLinks.slice(0, Math.max(0, (options.maxPages ?? 20) - 1))) {
      if (visitedUrls.includes(link.href)) continue;
      const pageCaption = videoPlanCaptionForPage(videoPlan, link.href) ?? `Next page: ${link.text || new URL(link.href).pathname}`;
      await showTransition(page, pageCaption, options);
      await visit(page, link.href, actions, visitedUrls);
      await collectPageSummary(page, pageSummaries);
      videoPlan = createVideoPlan(analysis, pageSummaries);
      await showSegmentSubtitle(page, videoPlanCaptionForPage(videoPlan, page.url()) ?? (link.text || new URL(link.href).pathname), "Page", options);
      screenshots.push(await takeScreenshot(page, outputs.screenshotsDir, link.text || new URL(link.href).pathname));
      actions.push({ type: "screenshot", target: link.text || link.href, success: true, timestamp: nowIso() });
      await confirmFeaturesFromPage(page, analysis, confirmedFeatures);
      await recordVisibleSections(page, outputs, actions, screenshots, recordedSegments, "section", options, videoPlan);
      if (actions.length >= (options.maxActions ?? 80)) break;
    }

    if (videoPlan) await showTransition(page, videoPlan.outroCaption, options);
    else await showTransition(page, "Demo complete", options);
    const videos = context ? await collectRecordedVideos(context, outputs.rawVideoDir, outputs.finalVideoPath) : [];
    context = undefined;
    return { visitedUrls, actions, screenshots, videos, confirmedFeatures: [...confirmedFeatures.values()], pageSummaries, videoPlan };
  } finally {
    if (context) await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
}

async function collectPageSummary(page: Page, summaries: PageTextSummary[]): Promise<void> {
  const scan = await scanPage(page);
  const url = page.url();
  if (summaries.some((summary) => summary.url === url)) return;
  summaries.push({
    url,
    title: scan.title,
    headings: uniqueStrings(scan.headings).slice(0, 16),
    sections: scan.sectionTexts.map((section) => ({
      label: section.label,
      text: section.text
    })),
    links: scan.links.slice(0, 40),
    buttons: uniqueStrings(scan.buttons).slice(0, 30),
    fields: scan.fields.map((field) => ({ label: field.label, type: field.type })).slice(0, 20),
    visibleText: scan.visibleText
  });
}

async function visit(page: Page, url: string, actions: BrowserAction[], visitedUrls: string[]): Promise<void> {
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    visitedUrls.push(page.url());
    actions.push({ type: "goto", url, success: true, timestamp: nowIso() });
  } catch (error) {
    actions.push({ type: "goto", url, success: false, error: error instanceof Error ? error.message : String(error), timestamp: nowIso() });
  }
}

async function fillSafeFields(page: Page, actions: BrowserAction[], options: CliOptions): Promise<void> {
  const scan = await scanPage(page);
  for (const field of scan.fields.slice(0, 6)) {
    if (actions.length >= (options.maxActions ?? 80)) return;
    const value = fakeValueForField(field.label, "demo");
    try {
      const locator = field.selector ? page.locator(field.selector).first() : page.getByPlaceholder(field.label).first();
      const clickBox = await locator.boundingBox().catch(() => null);
      if (field.selector) {
        await page.locator(field.selector).first().fill(value, { timeout: 1000 });
      } else {
        await page.getByPlaceholder(field.label).first().fill(value, { timeout: 1000 }).catch(async () => {
          await page.getByLabel(field.label).first().fill(value, { timeout: 1000 });
        });
      }
      actions.push({ type: "fill", target: field.label, value: field.type === "password" ? "[REDACTED]" : value, success: true, timestamp: nowIso() });
      await playClickEffect(page, clickBox, options);
      await waitForInteractionDelay(page, options);
    } catch (error) {
      actions.push({ type: "fill", target: field.label, value: field.type === "password" ? "[REDACTED]" : value, success: false, error: error instanceof Error ? error.message : String(error), timestamp: nowIso() });
    }
  }
}

async function clickSafeButtons(
  page: Page,
  outputs: OutputPaths,
  actions: BrowserAction[],
  screenshots: string[],
  recordedSegments: Set<string>,
  options: CliOptions,
  videoPlan?: VideoPlan
): Promise<void> {
  const clicked = new Set<string>();
  for (let pass = 0; pass < 4; pass += 1) {
    const scan = await scanPage(page);
    const labels = sortLabelsByPlan(scan.buttons.filter((label) => !clicked.has(label)), videoPlan).slice(0, 16);
    if (labels.length === 0) return;
    for (const label of labels) {
      if (actions.length >= (options.maxActions ?? 80)) return;
      if (clicked.has(label)) continue;
      if (isDangerousAction(label)) {
        clicked.add(label);
        actions.push({ type: "click", target: label, success: false, error: "Skipped destructive-looking action.", timestamp: nowIso() });
        continue;
      }
      if (!isLikelySafeButton(label)) continue;
      try {
        await showTransition(page, videoPlanCaptionForClick(videoPlan, label) ?? `Opening: ${label}`, options);
        const button = page.getByRole("button", { name: label }).first();
        const clickBox = await button.boundingBox().catch(() => null);
        await button.click({ timeout: 1500 });
        clicked.add(label);
        actions.push({ type: "click", target: label, success: true, timestamp: nowIso() });
        await playClickEffect(page, clickBox, options);
        await waitForInteractionDelay(page, options);
        await showSegmentSubtitle(page, `After clicking ${label}`, "Interaction", options);
        if (options.formFilling !== false) await fillSafeFields(page, actions, options);
        screenshots.push(await takeScreenshot(page, outputs.screenshotsDir, `after-${label}`));
        actions.push({ type: "screenshot", target: `after ${label}`, success: true, timestamp: nowIso() });
        await recordVisibleSections(page, outputs, actions, screenshots, recordedSegments, "view", options);
      } catch {
        clicked.add(label);
        continue;
      }
    }
  }
}

async function recordVisibleSections(
  page: Page,
  outputs: OutputPaths,
  actions: BrowserAction[],
  screenshots: string[],
  recordedSegments: Set<string>,
  prefix: string,
  options: CliOptions,
  videoPlan?: VideoPlan
): Promise<void> {
  const scan = await scanPage(page);
  for (const section of sortSectionsByPlan(scan.sections, videoPlan)) {
    if (actions.length >= (options.maxActions ?? 80)) return;
    const key = `${prefix}:${section.id}`;
      if (recordedSegments.has(key)) continue;
    recordedSegments.add(key);
    try {
      await showTransition(page, videoPlanCaptionForSection(videoPlan, page.url(), section.label) ?? `${capitalize(prefix)}: ${section.label}`, options);
      await page.locator(`#${cssEscape(section.id)}`).first().scrollIntoViewIfNeeded({ timeout: 1000 });
      await showSegmentSubtitle(page, section.label, prefix === "view" ? "App view" : "Page section", options);
      actions.push({ type: "wait", target: `${prefix}:${section.label}`, success: true, timestamp: nowIso() });
      screenshots.push(await takeScreenshot(page, outputs.screenshotsDir, `${prefix}-${section.id}-${section.label}`));
      actions.push({ type: "screenshot", target: `${prefix} ${section.label}`, success: true, timestamp: nowIso() });
    } catch (error) {
      actions.push({ type: "wait", target: `${prefix}:${section.label}`, success: false, error: error instanceof Error ? error.message : String(error), timestamp: nowIso() });
    }
  }
}

function videoPlanCaptionForPage(plan: VideoPlan | undefined, url: string): string | undefined {
  return plan?.prioritizedPages.find((page) => page.url === url)?.caption;
}

function videoPlanCaptionForSection(plan: VideoPlan | undefined, pageUrl: string, label: string): string | undefined {
  return plan?.sectionCallouts.find((section) => section.pageUrl === pageUrl && section.label === label)?.caption;
}

function videoPlanCaptionForClick(plan: VideoPlan | undefined, label: string): string | undefined {
  const target = plan?.clickTargets.find((item) => item.label === label);
  return target ? `Action: ${target.label}` : undefined;
}

function sortLinksByPlan(links: Array<{ text: string; href: string }>, plan: VideoPlan | undefined): Array<{ text: string; href: string }> {
  if (!plan) return links;
  return [...links].sort((a, b) => pagePriority(plan, b.href) - pagePriority(plan, a.href));
}

function sortLabelsByPlan(labels: string[], plan: VideoPlan | undefined): string[] {
  if (!plan) return labels;
  return [...labels].sort((a, b) => clickPriority(plan, b) - clickPriority(plan, a));
}

function sortSectionsByPlan<T extends { label: string }>(sections: T[], plan: VideoPlan | undefined): T[] {
  if (!plan) return sections;
  return [...sections].sort((a, b) => sectionPriority(plan, b.label) - sectionPriority(plan, a.label));
}

function pagePriority(plan: VideoPlan, url: string): number {
  return plan.prioritizedPages.find((page) => page.url === url)?.priority ?? 0;
}

function clickPriority(plan: VideoPlan, label: string): number {
  return plan.clickTargets.find((target) => target.label === label)?.priority ?? 0;
}

function sectionPriority(plan: VideoPlan, label: string): number {
  return plan.sectionCallouts.find((section) => section.label === label)?.priority ?? 0;
}

async function internalLinksFor(page: Page, baseUrl: string): Promise<Array<{ text: string; href: string }>> {
  const base = new URL(baseUrl);
  const scan = await scanPage(page);
  const unique = new Map<string, { text: string; href: string }>();
  for (const link of scan.links) {
    const url = new URL(link.href);
    if (url.origin !== base.origin) continue;
    if (url.hash && `${url.origin}${url.pathname}` === `${base.origin}${base.pathname}`) continue;
    unique.set(url.href, { text: link.text || path.basename(url.pathname), href: url.href });
  }
  return [...unique.values()];
}

async function confirmFeaturesFromPage(page: Page, analysis: ProjectAnalysis, features: Map<string, FeatureInfo>): Promise<void> {
  const scan = await scanPage(page);
  const pageText = `${scan.title} ${scan.links.map((link) => link.text).join(" ")} ${scan.buttons.join(" ")} ${scan.fields.map((field) => field.label).join(" ")}`.toLowerCase();
  const currentPath = new URL(page.url()).pathname;

  for (const feature of analysis.detectedFeatures) {
    const routeMatches = feature.route && normalizePath(feature.route) === normalizePath(currentPath);
    const titleMatches = pageText.includes(feature.title.toLowerCase().split("/")[0]);
    if (!routeMatches && !titleMatches) continue;
    features.set(feature.id, {
      ...feature,
      source: "browser",
      status: "confirmed",
      confidence: Math.max(feature.confidence, 0.82),
      route: feature.route ?? currentPath
    });
  }

  if (features.size === 0 && currentPath === "/") {
    features.set("homepage", {
      id: "homepage",
      title: "Homepage",
      description: "The browser opened the homepage successfully.",
      source: "browser",
      confidence: 0.9,
      route: "/",
      status: "confirmed"
    });
  }
}

function normalizePath(value: string): string {
  return value.endsWith("/") && value !== "/" ? value.slice(0, -1) : value;
}

function cssEscape(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

async function showTransition(page: Page, title: string, options: CliOptions): Promise<void> {
  const delayMs = options.transitionDelayMs ?? 900;
  if (options.autoMessages === false) {
    await page.waitForTimeout(delayMs);
    return;
  }

  await ensureVideoOverlay(page, options);
  await page.evaluate((text) => {
    const overlay = document.getElementById("codetovid-video-overlay");
    const card = document.getElementById("codetovid-transition-card");
    const subtitle = document.getElementById("codetovid-subtitle");
    if (!overlay || !card || !subtitle) return;
    overlay.classList.add("is-transition");
    overlay.classList.toggle("is-fade", overlay.dataset.transitionEffect === "fade");
    overlay.hidden = false;
    card.hidden = false;
    subtitle.hidden = true;
    card.textContent = text;
  }, title);
  await page.waitForTimeout(delayMs);
}

async function showSegmentSubtitle(page: Page, title: string, context: string, options: CliOptions): Promise<void> {
  const delayMs = options.sectionDelayMs ?? 500;
  if (options.autoMessages === false) {
    await page.waitForTimeout(delayMs);
    return;
  }

  await ensureVideoOverlay(page, options);
  await page.evaluate(
    ({ title: segmentTitle, context: segmentContext }) => {
      const overlay = document.getElementById("codetovid-video-overlay");
      const card = document.getElementById("codetovid-transition-card");
      const subtitle = document.getElementById("codetovid-subtitle");
      if (!overlay || !card || !subtitle) return;
      overlay.classList.remove("is-transition", "is-fade");
      overlay.hidden = false;
      card.hidden = true;
      subtitle.hidden = false;
      subtitle.textContent = `${segmentContext}: ${segmentTitle}`;
    },
    { title, context }
  );
  await page.waitForTimeout(delayMs);
}

async function waitForInteractionDelay(page: Page, options: CliOptions): Promise<void> {
  const delayMs = options.interactionDelayMs ?? 0;
  if (delayMs > 0) await page.waitForTimeout(delayMs);
}

async function playClickEffect(
  page: Page,
  box: { x: number; y: number; width: number; height: number } | null,
  options: CliOptions
): Promise<void> {
  if (!box || (options.clickHighlight === false && options.clickZoom === false)) return;

  const durationMs = options.clickZoomDurationMs ?? 650;
  await ensureVideoOverlay(page, options).catch(() => undefined);
  await page
    .evaluate(
      ({ rect, clickHighlight, clickZoom, clickZoomScale, duration }) => {
        const centerX = rect.x + rect.width / 2;
        const centerY = rect.y + rect.height / 2;
        const overlay = document.getElementById("codetovid-video-overlay");

        if (clickHighlight && overlay) {
          const pulse = document.createElement("div");
          pulse.className = "codetovid-click-pulse";
          pulse.style.left = `${centerX}px`;
          pulse.style.top = `${centerY}px`;
          overlay.append(pulse);
          window.setTimeout(() => pulse.remove(), duration + 120);
        }

        if (clickZoom) {
          document.body.animate(
            [
              { transform: "scale(1)", transformOrigin: `${centerX}px ${centerY}px` },
              { transform: `scale(${clickZoomScale})`, transformOrigin: `${centerX}px ${centerY}px`, offset: 0.42 },
              { transform: "scale(1)", transformOrigin: `${centerX}px ${centerY}px` }
            ],
            {
              duration,
              easing: "cubic-bezier(.2,.8,.2,1)"
            }
          );
        }
      },
      {
        rect: box,
        clickHighlight: options.clickHighlight !== false,
        clickZoom: options.clickZoom === true,
        clickZoomScale: options.clickZoomScale ?? 1.08,
        duration: durationMs
      }
    )
    .catch(() => undefined);

  if (durationMs > 0) await page.waitForTimeout(durationMs);
}

async function ensureVideoOverlay(page: Page, options: CliOptions): Promise<void> {
  await page.evaluate(({ messagePosition, transitionEffect }) => {
    const existing = document.getElementById("codetovid-video-overlay");
    if (existing) {
      existing.dataset.transitionEffect = transitionEffect;
      return;
    }
    const verticalPosition = {
      top: "top: 28px;",
      center: "top: 50%; transform: translate(-50%, -50%);",
      bottom: "bottom: 28px;"
    }[messagePosition];

    const style = document.createElement("style");
    style.id = "codetovid-video-overlay-style";
    style.textContent = `
      #codetovid-video-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        pointer-events: none;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        transition: background 220ms ease;
      }
      #codetovid-video-overlay.is-transition.is-fade {
        background: rgba(6, 10, 18, 0.18);
      }
      #codetovid-transition-card {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        max-width: min(760px, calc(100vw - 80px));
        padding: 22px 28px;
        border-radius: 18px;
        color: #ffffff;
        background: rgba(13, 18, 32, 0.88);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.28);
        font-size: 26px;
        font-weight: 780;
        line-height: 1.18;
        text-align: center;
        backdrop-filter: blur(12px);
      }
      #codetovid-subtitle {
        position: absolute;
        left: 50%;
        ${verticalPosition}
        transform: ${messagePosition === "center" ? "translate(-50%, -50%)" : "translateX(-50%)"};
        max-width: min(960px, calc(100vw - 64px));
        padding: 12px 18px;
        border-radius: 999px;
        color: #ffffff;
        background: rgba(13, 18, 32, 0.82);
        box-shadow: 0 16px 48px rgba(0, 0, 0, 0.24);
        font-size: 17px;
        font-weight: 720;
        line-height: 1.25;
        text-align: center;
        backdrop-filter: blur(10px);
      }
      .codetovid-click-pulse {
        position: absolute;
        width: 22px;
        height: 22px;
        margin-left: -11px;
        margin-top: -11px;
        border-radius: 999px;
        border: 2px solid rgba(255, 255, 255, 0.96);
        background: rgba(80, 144, 255, 0.7);
        box-shadow: 0 0 0 0 rgba(80, 144, 255, 0.42), 0 10px 30px rgba(0, 0, 0, 0.24);
        animation: codetovid-click-pulse 680ms cubic-bezier(.16,1,.3,1) forwards;
      }
      @keyframes codetovid-click-pulse {
        0% {
          opacity: 0;
          transform: scale(0.52);
          box-shadow: 0 0 0 0 rgba(80, 144, 255, 0.42), 0 10px 30px rgba(0, 0, 0, 0.24);
        }
        18% {
          opacity: 1;
        }
        100% {
          opacity: 0;
          transform: scale(2.5);
          box-shadow: 0 0 0 28px rgba(80, 144, 255, 0), 0 10px 30px rgba(0, 0, 0, 0);
        }
      }
    `;

    const overlay = document.createElement("div");
    overlay.id = "codetovid-video-overlay";
    overlay.dataset.transitionEffect = transitionEffect;
    overlay.setAttribute("aria-hidden", "true");
    const card = document.createElement("div");
    card.id = "codetovid-transition-card";
    const subtitle = document.createElement("div");
    subtitle.id = "codetovid-subtitle";
    overlay.append(card, subtitle);
    document.documentElement.append(style, overlay);
  }, { messagePosition: options.messagePosition ?? "bottom", transitionEffect: options.transitionEffect ?? "fade" });
}

function capitalize(value: string): string {
  return value.slice(0, 1).toUpperCase() + value.slice(1);
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}
