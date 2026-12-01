import { join, resolve } from "node:path";
import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import api from "./api";

// The release pipeline bundles this entrypoint. Resolve the frontend from
// the deployed layout instead of assuming this file still lives under src/.
const candidates = new Set([
  resolve(import.meta.dirname, "dist"),
  resolve(process.cwd(), "dist"),
  resolve(process.cwd(), "packages/web/dist"),
  resolve(import.meta.dirname, "../dist"),
  resolve(import.meta.dirname, "../../packages/web/dist"),
  import.meta.dirname,
]);

let distDir: string | undefined;
for (const directory of candidates) {
  if (await Bun.file(join(directory, "index.html")).exists()) {
    distDir = directory;
    break;
  }
}

if (!distDir) {
  throw new Error(`Built frontend (index.html) not found. Checked: ${[...candidates].join(", ")}`);
}

const app = new Hono();
app.route("/", api);
// Do not serve the frontend for an unknown API endpoint or missing asset.
app.all("/api", (c) => c.notFound());
app.all("/api/*", (c) => c.notFound());
const staticFiles = serveStatic({ root: distDir });
app.use(async (c, next) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(c.req.path);
  } catch {
    return c.notFound();
  }
  if (pathname.split(/[\/\\]/).some((segment) => segment.startsWith("."))) {
    return c.notFound();
  }
  // Some bundles sit alongside the frontend. Never expose other files from
  // the bundle directory in that layout.
  if (distDir === import.meta.dirname && !/^(?:\/(?:assets|fonts|images|videos)\/|\/(?:index\.html|deadlock-mark\.svg|favicon\.ico|og-image\.png|runable\.js)?$)/.test(c.req.path)) {
    return next();
  }
  return staticFiles(c, next);
});
app.get("*", (c) => {
  if (!c.req.header("accept")?.includes("text/html") || /\/[^/]+\.[^/]+$/.test(c.req.path)) {
    return c.notFound();
  }
  return new Response(Bun.file(join(distDir, "index.html")), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
});

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: Number(process.env.PORT ?? 8080),
  fetch: app.fetch,
});
console.log(`Web server listening on ${server.url} (frontend: ${distDir})`);
