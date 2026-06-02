const DANGEROUS_TEXT = /\b(delete|remove|purchase|checkout|pay|payment|send|upload|change password|invite|email|post publicly|destroy|reset)\b/i;
const SAFE_INTERACTIVE_TEXT = /\b(menu|nav|open|close|details|learn|view|show|hide|tab|filter|search|dashboard|settings|profile|home|about)\b/i;

export function isDangerousAction(label: string): boolean {
  return DANGEROUS_TEXT.test(label);
}

export function isLikelySafeButton(label: string): boolean {
  if (!label.trim()) return false;
  if (/back to overview/i.test(label)) return false;
  if (isDangerousAction(label)) return false;
  return SAFE_INTERACTIVE_TEXT.test(label) || label.length <= 32;
}

export function fakeValueForField(label: string, fallback: string): string {
  const normalized = label.toLowerCase();
  if (normalized.includes("email")) return "demo@example.com";
  if (normalized.includes("user")) return "demo";
  if (normalized.includes("password")) return "password123";
  if (normalized.includes("search")) return "demo";
  return fallback;
}
