import assert from "node:assert/strict";
import test from "node:test";
import { defaultCliOptions, mergeOptionsWithConfig } from "../../src/core/config.js";

test("merges recording customization from config", () => {
  const options = mergeOptionsWithConfig(defaultCliOptions("."), {
    autoMessages: false,
    messagePosition: "top",
    videoStyle: "fast-launch-video",
    transitionDelayMs: 1200,
    sectionDelayMs: 250,
    interactionDelayMs: 50,
    transitionEffect: "none",
    clickHighlight: false,
    clickZoom: true,
    clickZoomScale: 1.2,
    clickZoomDurationMs: 300,
    browserActions: false,
    formFilling: false,
    keepRuns: 0
  });

  assert.equal(options.videoStyle, "fast-launch-video");
  assert.equal(options.autoMessages, false);
  assert.equal(options.messagePosition, "top");
  assert.equal(options.transitionDelayMs, 1200);
  assert.equal(options.sectionDelayMs, 250);
  assert.equal(options.interactionDelayMs, 50);
  assert.equal(options.transitionEffect, "none");
  assert.equal(options.clickHighlight, false);
  assert.equal(options.clickZoom, true);
  assert.equal(options.clickZoomScale, 1.2);
  assert.equal(options.clickZoomDurationMs, 300);
  assert.equal(options.browserActions, false);
  assert.equal(options.formFilling, false);
  assert.equal(options.keepRuns, 0);
});

test("applies video style preset defaults", () => {
  const options = mergeOptionsWithConfig(defaultCliOptions("."), {
    videoStyle: "high-energy-demo"
  });

  assert.equal(options.videoStyle, "high-energy-demo");
  assert.equal(options.messagePosition, "center");
  assert.equal(options.clickZoom, true);
  assert.ok((options.clickZoomScale ?? 0) > 1);
  assert.ok((options.transitionDelayMs ?? 0) < 600);
});

test("noVideo disables recording", () => {
  const base = defaultCliOptions(".");
  base.noVideo = true;
  const options = mergeOptionsWithConfig(base, { recordVideo: true });

  assert.equal(options.recordVideo, false);
});

test("custom outputRoot remains configurable", () => {
  const options = mergeOptionsWithConfig(defaultCliOptions("."), { outputRoot: "C:/tmp/codetovid" });

  assert.equal(options.outputRoot, "C:/tmp/codetovid");
});

test("rejects invalid numeric config", () => {
  assert.throws(() => {
    mergeOptionsWithConfig(defaultCliOptions("."), { maxPages: 0 });
  }, /maxPages must be a positive integer/);
});

test("rejects invalid video style config", () => {
  assert.throws(() => {
    mergeOptionsWithConfig(defaultCliOptions("."), { videoStyle: "flashy" as never });
  }, /videoStyle must be one of/);
});
