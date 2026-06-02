import http from "node:http";
import https from "node:https";

export async function waitForUrl(url: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await canReach(url)) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

export async function findReachableUrl(candidates: string[], timeoutMs: number): Promise<string | undefined> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const candidate of candidates) {
      if (await canReach(candidate)) return candidate;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return undefined;
}

function canReach(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(url);
      const client = parsed.protocol === "https:" ? https : http;
      const request = client.get(parsed, (response) => {
        response.resume();
        resolve(Boolean(response.statusCode && response.statusCode < 500));
      });
      request.setTimeout(2000, () => {
        request.destroy();
        resolve(false);
      });
      request.on("error", () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}
