import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? process.cwd());
const port = Number(process.argv[3] ?? 4173);

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const requestedPath = path.normalize(decodeURIComponent(requestUrl.pathname)).replace(/^(\.\.[\\/])+/, "");
  const candidate = path.join(root, requestedPath);
  const filePath = await resolveFile(candidate);

  if (!filePath || !filePath.startsWith(root)) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  response.writeHead(200, { "content-type": contentTypes[path.extname(filePath)] ?? "application/octet-stream" });
  createReadStream(filePath).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`Static server ready at http://127.0.0.1:${port}\n`);
});

async function resolveFile(candidate: string): Promise<string | undefined> {
  try {
    const info = await stat(candidate);
    if (info.isFile()) return candidate;
    if (info.isDirectory()) return path.join(candidate, "index.html");
  } catch {
    return path.join(root, "index.html");
  }
  return undefined;
}
