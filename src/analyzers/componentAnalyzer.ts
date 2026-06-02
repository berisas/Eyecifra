import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ComponentInfo, FormInfo } from "../core/types.js";
import { listFiles } from "../utils/fs.js";

export async function analyzeComponents(projectRoot: string, excludePaths: string[] = []): Promise<ComponentInfo[]> {
  const files = await listFiles(projectRoot, { exclude: excludePaths });
  return files
    .filter((file) => /\.(tsx|jsx)$/.test(file))
    .map((file) => {
      const name = path.basename(file).replace(/\.(tsx|jsx)$/, "");
      const relative = path.relative(projectRoot, file).replace(/\\/g, "/");
      const kind = /(?:pages|app)\//.test(relative) ? "page" : /layout/i.test(name) ? "layout" : /^[A-Z]/.test(name) ? "component" : "unknown";
      return { name, file: relative, kind };
    });
}

export async function analyzeForms(projectRoot: string, excludePaths: string[] = []): Promise<FormInfo[]> {
  const files = (await listFiles(projectRoot, { exclude: excludePaths })).filter((file) => /\.(tsx?|jsx?|html)$/.test(file));
  const forms: FormInfo[] = [];

  for (const file of files) {
    const text = await readFile(file, "utf8").catch(() => "");
    const controlTags = [...text.matchAll(/<(input|textarea|select)\b[^>]*>/gi)].map((match) => match[0]);
    if (!/<form\b/i.test(text) && controlTags.length === 0) continue;

    const fields = new Set<string>();
    for (const tag of controlTags) {
      if (/\btype=["']?(?:hidden|button|submit|file)["']?/i.test(tag)) continue;
      const label =
        attr(tag, "placeholder") ||
        attr(tag, "aria-label") ||
        attr(tag, "name") ||
        attr(tag, "id") ||
        tag.match(/^<(\w+)/)?.[1] ||
        "";
      if (label && label.length < 80) fields.add(label.trim());
    }

    const relative = path.relative(projectRoot, file).replace(/\\/g, "/");
    forms.push({
      id: `form-${forms.length + 1}`,
      label: inferFormLabel(relative, text),
      file: relative,
      fields: [...fields].slice(0, 12)
    });
  }

  return forms;
}

function attr(tag: string, name: string): string | undefined {
  return tag.match(new RegExp(`\\b${name}=["'\x60]([^"'\x60]+)["'\x60]`, "i"))?.[1];
}

function inferFormLabel(relative: string, text: string): string {
  const combined = `${relative} ${text.slice(0, 500)}`.toLowerCase();
  if (combined.includes("login") || combined.includes("signin")) return "Login form";
  if (combined.includes("signup") || combined.includes("register")) return "Signup form";
  if (combined.includes("search")) return "Search form";
  if (combined.includes("filter")) return "Filter form";
  return "Form";
}
