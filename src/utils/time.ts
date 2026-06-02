export function nowIso(): string {
  return new Date().toISOString();
}

export function timestampForPath(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, "-");
}
