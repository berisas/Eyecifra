export type LogLevel = "debug" | "info" | "warn" | "error";

export interface Logger {
  debug(message: string): void;
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export function createLogger(debugEnabled = false, quiet = false): Logger {
  const write = (level: LogLevel, message: string): void => {
    if (quiet) return;
    if (level === "debug" && !debugEnabled) return;
    const prefix = level.toUpperCase().padEnd(5);
    const stream = level === "error" ? process.stderr : process.stdout;
    stream.write(`[${prefix}] ${message}\n`);
  };

  return {
    debug: (message) => write("debug", message),
    info: (message) => write("info", message),
    warn: (message) => write("warn", message),
    error: (message) => write("error", message)
  };
}
