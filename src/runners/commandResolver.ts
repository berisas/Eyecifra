import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CliOptions, CommandSpec, FrameworkInfo, PackageManager } from "../core/types.js";
import { exists } from "../utils/fs.js";
import { parseCommand } from "../utils/shell.js";

export function resolveInstallCommand(packageManager: PackageManager, options: CliOptions): CommandSpec | undefined {
  if (options.noInstall) return undefined;
  if (options.installCommand) return parseCommand(options.installCommand);

  const commands: Record<PackageManager, string> = {
    npm: "npm install",
    pnpm: "pnpm install",
    yarn: "yarn install",
    bun: "bun install"
  };

  return parseCommand(commands[packageManager]);
}

export async function resolveStartCommand(
  projectRoot: string,
  packageManager: PackageManager,
  scripts: Record<string, string>,
  framework: FrameworkInfo,
  options: CliOptions
): Promise<CommandSpec> {
  if (options.startCommand) return parseCommand(options.startCommand);

  for (const script of ["dev", "start", "serve", "preview"]) {
    if (scripts[script]) {
      const hostSuffix = framework.name === "vite-react" && script === "dev" ? " -- --host 127.0.0.1" : "";
      return parseCommand(`${packageManager} run ${script}${hostSuffix}`);
    }
  }

  if (framework.name === "static-html" || (await exists(path.join(projectRoot, "index.html")))) {
    const serverPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "staticServer.js");
    const port = options.port ?? 4173;
    return parseCommand(`node ${JSON.stringify(serverPath)} ${JSON.stringify(projectRoot)} ${port}`);
  }

  throw new Error("Could not determine start command. Provide --start-command or codetovid.config.json.");
}

export function defaultInstallDisplay(packageManager: PackageManager): string {
  return `${packageManager} install`;
}
