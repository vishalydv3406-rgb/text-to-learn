import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { protect, checkBody, finishStream } from "../server/http.js";
import { publicProof, extensions } from "../server/extensions.js";

async function fixture(t, secured = false) {
  const app = express();
  protect(app, secured);
  app.use(express.json(), checkBody, (req, res, next) => {
    req.owner = "fixture";
    next();
  });
  publicProof(app);
  extensions(app);
  app.post("/api/example", (req, res) => res.json(req.body));
  app.get("/api/stream", (_, res) => {
    res.type("application/x-ndjson");
    res.flushHeaders();
    throw Error("internal provider detail");
  });
  app.use(finishStream);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return (path, opts) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, opts);
}
test("private responses and errors get cache controls and matching browser headers", async (t) => {
  const get = await fixture(t, true);
  const config = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url)),
  );
  for (const r of [
    await get("example", { method: "POST" }),
    await get("proofs/invalid"),
  ]) {
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.equal(r.headers.has("x-powered-by"), false);
    for (const { key, value } of config.headers[0].headers)
      assert.equal(r.headers.get(key), value);
    assert.match(
      r.headers.get("content-security-policy"),
      /frame-ancestors 'self'/,
    );
  }
});
test("local development accepts local browser requests only", async (t) => {
  const get = await fixture(t);
  for (const [origin, status] of [
    ["http://localhost:5173", 200],
    ["http://127.0.0.1:5000", 200],
    ["https://example.org", 403],
    ["null", 403],
  ]) {
    assert.equal(
      (await get("example", { method: "POST", headers: { origin } })).status,
      status,
    );
  }
});
test("API handles empty operations and rejects unexpected body formats", async (t) => {
  const get = await fixture(t);
  const post = (body, type = "application/json") =>
    get("example", { method: "POST", body, headers: { "content-type": type } });
  assert.deepEqual(await (await post()).json(), {});
  assert.deepEqual(await (await post('{"minutes":[30]}')).json(), {
    minutes: [30],
  });
  assert.equal((await post("[]")).status, 400);
  assert.equal((await post("input", "text/plain")).status, 415);
});
test("reject invalid scan bytes before using the transcription provider", async (t) => {
  const get = await fixture(t);
  const r = await get("transcribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data: "data:image/jpeg;base64,SGVsbG8=" }),
  });
  assert.equal(r.status, 400);
});
test("late failures end the NDJSON response with a safe error", async (t) => {
  const r = await (await fixture(t))("stream");
  assert.deepEqual(await r.json(), {
    error: "Stream interrupted. Please retry.",
  });
});
