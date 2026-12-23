import { test } from "node:test";
import assert from "node:assert/strict";
import { requestModels, jsonBody } from "../server/model-fallback.js";
const track = () => () => {};
const models = ["first", "backup"];
test("short tutor stages reserve time for failover without shortening streams", async () => {
  for (const task of ["planner", "verifier", "decompose", "tutor"]) {
    const timers = [];
    const response = await requestModels(
      models,
      task,
      false,
      async (model) =>
        model === "first"
          ? new Response(null, { status: 503 })
          : Response.json(true),
      track,
      (ms) => {
        timers.push(ms);
        return new AbortController().signal;
      },
    );
    assert.deepEqual(timers, [18000, 8000]);
    assert.equal(await jsonBody(response), true);
  }
  const timers = [];
  await requestModels(
    models,
    "tutor",
    true,
    async () => new Response("data"),
    track,
    (ms) => {
      timers.push(ms);
      return new AbortController().signal;
    },
  );
  assert.deepEqual(timers, [90000]);
});
test("a stalled outline body leaves time for the backup", async () => {
  const timers = [],
    calls = [];
  const result = await requestModels(
    models,
    "outline",
    false,
    async (model, signal) => {
      calls.push(model);
      if (model === "backup") {
        assert.equal(signal.aborted, false);
        return Response.json({ ok: true });
      }
      return {
        ok: true,
        json() {
          timers[1].controller.abort(new DOMException("slow", "TimeoutError"));
          signal.throwIfAborted();
        },
      };
    },
    track,
    (ms) => {
      const controller = new AbortController();
      timers.push({ ms, controller });
      return controller.signal;
    },
  );
  assert.deepEqual(
    timers.map((t) => t.ms),
    [90000, 25000],
  );
  assert.deepEqual(calls, models);
  assert.deepEqual(await jsonBody(result), { ok: true });
});
test("successful primary JSON is consumed once", async () => {
  let calls = 0;
  const res = await requestModels(
    models,
    "lesson",
    false,
    async () => {
      calls++;
      return Response.json({ text: "ok" });
    },
    track,
  );
  assert.deepEqual(await jsonBody(res), { text: "ok" });
  assert.equal(calls, 1);
});
test("a 503 switches to backup and records a failed attempt", async () => {
  const failed = [];
  const response = await requestModels(
    models,
    "general",
    false,
    async (m) =>
      m === "first" ? new Response(null, { status: 503 }) : Response.json(42),
    (m) => (u, f) => {
      if (f) failed.push(m);
    },
  );
  assert.equal(await jsonBody(response), 42);
  assert.deepEqual(failed, ["first"]);
});
test("quota and configuration errors stop immediately", async () => {
  for (const status of [400, 401, 403, 429]) {
    let calls = 0;
    await assert.rejects(
      requestModels(
        models,
        "general",
        false,
        async () => {
          calls++;
          return new Response(null, { status });
        },
        track,
      ),
      { providerStatus: status },
    );
    assert.equal(calls, 1);
  }
});
test("no second request after overall timeout", async () => {
  let calls = 0;
  const deadline = new AbortController();
  await assert.rejects(
    requestModels(
      models,
      "lesson",
      false,
      async () => {
        calls++;
        deadline.abort();
        throw Error("timeout");
      },
      track,
      () => deadline.signal,
    ),
    /timeout/,
  );
  assert.equal(calls, 1);
});
test("streamed tutor output is passed through unread", async () => {
  const r = await requestModels(
    models,
    "tutor",
    true,
    async () => new Response("data: hello"),
    track,
  );
  assert.equal(r.bodyUsed, false);
  assert.equal(await r.text(), "data: hello");
});
