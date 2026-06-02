import path from "node:path";
import type { FrameworkInfo } from "../core/types.js";
import { exists, listFiles } from "../utils/fs.js";
import { allDependencies, type PackageJson } from "./packageAnalyzer.js";

export async function detectFramework(projectRoot: string, pkg?: PackageJson): Promise<FrameworkInfo> {
  const deps = allDependencies(pkg);
  const evidence: string[] = [];
  const has = (name: string): boolean => Boolean(deps[name]);

  if (has("next") || (await existsAny(projectRoot, ["next.config.js", "next.config.mjs", "next.config.ts"]))) {
    if (has("next")) evidence.push("next dependency in package.json");
    evidence.push("Next.js config or dependency detected");
    return { name: "next", confidence: 0.96, evidence };
  }

  if (has("vite") && has("react")) {
    evidence.push("vite and react dependencies in package.json");
    if (await existsAny(projectRoot, ["vite.config.js", "vite.config.ts", "vite.config.mjs"])) {
      evidence.push("vite config file found");
    }
    return { name: "vite-react", confidence: 0.95, evidence };
  }

  if (has("react-scripts")) {
    return { name: "create-react-app", confidence: 0.94, evidence: ["react-scripts dependency in package.json"] };
  }

  const serverFiles = (await listFiles(projectRoot, { maxFiles: 200 })).filter((file) => /(?:^|[\\/])server\.(?:js|ts|mjs|cjs)$/.test(file));
  if (has("express") && serverFiles.length > 0) {
    return { name: "express", confidence: 0.85, evidence: ["express dependency in package.json", `server file: ${path.relative(projectRoot, serverFiles[0])}`] };
  }

  if (has("react")) {
    return { name: "react", confidence: 0.7, evidence: ["react dependency in package.json"] };
  }

  if (await exists(path.join(projectRoot, "index.html"))) {
    return { name: "static-html", confidence: 0.82, evidence: ["index.html found with no stronger framework signal"] };
  }

  return { name: "unknown", confidence: 0.2, evidence: ["no known framework signals found"] };
}

async function existsAny(root: string, names: string[]): Promise<boolean> {
  for (const name of names) {
    if (await exists(path.join(root, name))) return true;
  }
  return false;
}
