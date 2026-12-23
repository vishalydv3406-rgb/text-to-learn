import { isIP } from "node:net";
const headers = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
  "Content-Security-Policy":
    "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:",
};

export function protect(app, secured) {
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set(headers);
    next();
  });
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (!secured) {
      const local = (h) =>
        h === "localhost" ||
        h === "[::1]" ||
        (isIP(h) === 4 && h.startsWith("127."));
      const origin = req.get("Origin");
      if (
        !local(req.hostname) ||
        (origin && (!URL.canParse(origin) || !local(new URL(origin).hostname)))
      )
        return res.status(403).json({ error: "Local requests only." });
    }
    next();
  });
}

export function checkBody(req, res, next) {
  if (["POST", "PATCH", "PUT"].includes(req.method)) {
    if (req.body === undefined) {
      if (
        req.headers["transfer-encoding"] ||
        Number(req.get("content-length")) > 0
      )
        return res.status(415).json({ error: "Send JSON data." });
      req.body = {};
    }
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
      return res.status(400).json({ error: "Expected a JSON object." });
  }
  next();
}

export function finishStream(err, req, res, next) {
  if (!res.headersSent) return next(err);
  if (res.destroyed || res.writableEnded) return;
  if (
    String(res.getHeader("Content-Type")).startsWith("application/x-ndjson")
  ) {
    res.end(
      JSON.stringify({ error: "Stream interrupted. Please retry." }) + "\n",
    );
    return;
  }
  next(err);
}
