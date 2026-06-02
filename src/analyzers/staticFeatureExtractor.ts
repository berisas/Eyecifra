import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ComponentInfo, FeatureInfo, FormInfo, RouteInfo } from "../core/types.js";
import { listFiles } from "../utils/fs.js";
import { safePreview } from "../safety/redactor.js";

const HEURISTICS: Array<[RegExp, string, string]> = [
  [/(login|signin|auth)/i, "Authentication", "Login or authentication flow detected."],
  [/(signup|register)/i, "Account creation", "Signup or registration flow detected."],
  [/(dashboard|homepanel)/i, "Dashboard", "Dashboard interface detected."],
  [/(search|filter)/i, "Search/filtering", "Search or filtering controls detected."],
  [/(settings|preferences)/i, "Settings", "Settings or preferences area detected."],
  [/(profile|account)/i, "User profile", "Profile or account management area detected."],
  [/(upload|import)/i, "Upload/import flow", "Upload or import capability detected."],
  [/(chart|graph|analytics)/i, "Analytics/visualization", "Analytics or visualization UI detected."],
  [/(cart|checkout)/i, "Commerce flow", "Commerce flow detected; checkout is not exercised."],
  [/(editor|canvas)/i, "Editing/creation interface", "Editor or canvas interface detected."],
  [/(chat|message)/i, "Messaging/chat feature", "Messaging or chat functionality detected."]
];

export interface FeatureExtractionInput {
  projectRoot: string;
  routes: RouteInfo[];
  components: ComponentInfo[];
  forms: FormInfo[];
  excludePaths?: string[];
}

export async function extractStaticFeatures(input: FeatureExtractionInput): Promise<FeatureInfo[]> {
  const features = new Map<string, FeatureInfo>();

  for (const route of input.routes) {
    addByText(features, route.path, {
      files: route.file ? [route.file] : undefined,
      route: route.path,
      source: "static",
      confidence: route.source === "file" ? 0.72 : 0.62
    });
  }

  for (const component of input.components) {
    addByText(features, component.name, {
      files: [component.file],
      source: "static",
      confidence: component.kind === "component" || component.kind === "page" ? 0.7 : 0.55
    });
  }

  for (const form of input.forms) {
    addByText(features, `${form.label} ${form.fields.join(" ")}`, {
      files: form.file ? [form.file] : undefined,
      route: form.route,
      source: "static",
      confidence: 0.76
    });
  }

  await extractReadmeFeatures(input.projectRoot, features, input.excludePaths ?? []);

  return [...features.values()].sort((a, b) => b.confidence - a.confidence || a.title.localeCompare(b.title));
}

function addByText(
  features: Map<string, FeatureInfo>,
  text: string,
  context: Pick<FeatureInfo, "source" | "confidence" | "files" | "route">
): void {
  for (const [pattern, title, description] of HEURISTICS) {
    if (!pattern.test(text)) continue;
    const id = slug(title);
    const existing = features.get(id);
    features.set(id, {
      id,
      title,
      description: existing?.description ?? description,
      source: context.source,
      confidence: Math.max(existing?.confidence ?? 0, context.confidence),
      files: unique([...(existing?.files ?? []), ...(context.files ?? [])]),
      route: existing?.route ?? context.route,
      status: "detected"
    });
  }
}

async function extractReadmeFeatures(projectRoot: string, features: Map<string, FeatureInfo>, excludePaths: string[]): Promise<void> {
  const files = (await listFiles(projectRoot, { exclude: excludePaths })).filter((file) => /readme\.md$/i.test(file));
  for (const file of files) {
    const text = await readFile(file, "utf8").catch(() => "");
    for (const line of text.split(/\r?\n/)) {
      const heading = line.match(/^#{1,3}\s+(.+)/)?.[1];
      if (!heading) continue;
      addByText(features, heading, {
        source: "static",
        confidence: 0.58,
        files: [path.relative(projectRoot, file).replace(/\\/g, "/")]
      });
    }
    if (text.toLowerCase().includes("features")) {
      const id = "readme-feature-claims";
      features.set(id, {
        id,
        title: "README feature claims",
        description: `README includes feature-oriented documentation: ${safePreview(text, 120)}`,
        source: "static",
        confidence: 0.45,
        files: [path.relative(projectRoot, file).replace(/\\/g, "/")],
        status: "unverified"
      });
    }
  }
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function unique(values: string[]): string[] | undefined {
  const result = [...new Set(values)].filter(Boolean);
  return result.length > 0 ? result : undefined;
}
