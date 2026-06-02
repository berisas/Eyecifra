import { readFile } from "node:fs/promises";
import path from "node:path";
import type { RouteInfo } from "../core/types.js";
import { listFiles } from "../utils/fs.js";

const ROUTE_CODE_PATTERN = /(?:path=|to=|href=)["'`]([^"'`#][^"'`]*)["'`]/g;

export async function analyzeRoutes(projectRoot: string, excludePaths: string[] = []): Promise<RouteInfo[]> {
  const files = await listFiles(projectRoot, { exclude: excludePaths });
  const routes = new Map<string, RouteInfo>();

  for (const file of files) {
    const relative = path.relative(projectRoot, file).replace(/\\/g, "/");

    inferFileRoute(relative, file, routes);

    if (!/\.(tsx?|jsx?|html)$/.test(file)) continue;
    const text = await readFile(file, "utf8").catch(() => "");
    for (const match of text.matchAll(ROUTE_CODE_PATTERN)) {
      const route = normalizeRoute(match[1]);
      if (!route || route.startsWith("http") || route.startsWith("mailto:")) continue;
      routes.set(route, { path: route, source: "code", file: relative });
    }

    const title = text.match(/<title>(.*?)<\/title>/i)?.[1]?.trim();
    if (title && relative.endsWith("index.html")) {
      routes.set("/", { path: "/", source: "file", file: relative, title });
    }
  }

  if (routes.size === 0) {
    routes.set("/", { path: "/", source: "file" });
  }

  return [...routes.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function inferFileRoute(relative: string, fullPath: string, routes: Map<string, RouteInfo>): void {
  const normalized = relative.replace(/\\/g, "/");
  const pageMatch = normalized.match(/^(?:src\/)?(?:pages|app)\/(.+?)\.(?:tsx?|jsx?|mdx)$/);
  if (!pageMatch) return;

  let route = `/${pageMatch[1]}`;
  route = route
    .replace(/\/index$/, "/")
    .replace(/\/page$/, "")
    .replace(/\[(.+?)\]/g, ":$1")
    .replace(/\/+/g, "/");

  routes.set(route, { path: route, source: "file", file: relative });
}

function normalizeRoute(value: string): string | undefined {
  if (!value || value.startsWith("#") || value.startsWith(".")) return undefined;
  if (value.startsWith("/")) return value;
  if (/^[a-z]+:/i.test(value)) return value;
  return `/${value}`;
}
