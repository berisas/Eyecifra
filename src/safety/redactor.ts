const SECRET_PATTERNS = [
  /([A-Z0-9_]*(?:API|TOKEN|SECRET|KEY|PASSWORD|PASS|PRIVATE)[A-Z0-9_]*\s*[:=]\s*)(["']?)[^\s"',]+/gi,
  /(sk-[A-Za-z0-9_-]{16,})/g,
  /(ghp_[A-Za-z0-9_]{16,})/g,
  /(xox[baprs]-[A-Za-z0-9-]+)/g
];

export function redactSecretText(input: string): string {
  return SECRET_PATTERNS.reduce((text, pattern) => {
    return text.replace(pattern, (match, prefix?: string, quote?: string) => {
      if (prefix) return `${prefix}${quote ?? ""}[REDACTED]`;
      return "[REDACTED]";
    });
  }, input);
}

export function safePreview(input: string, maxLength = 160): string {
  const redacted = redactSecretText(input).replace(/\s+/g, " ").trim();
  return redacted.length > maxLength ? `${redacted.slice(0, maxLength - 3)}...` : redacted;
}

export function redactData<T>(input: T): T {
  if (typeof input === "string") return redactSecretText(input) as T;
  if (Array.isArray(input)) return input.map((item) => redactData(item)) as T;
  if (!input || typeof input !== "object") return input;

  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    output[key] = redactData(value);
  }
  return output as T;
}
