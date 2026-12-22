import { createHash } from "node:crypto";
import { track } from "./quality.js";
const vectors = new Map();
export let hfState = "idle";
let encoder,
  queue = Promise.resolve(),
  waiting = 0;
const model = "Xenova/all-MiniLM-L6-v2";
async function load() {
  hfState = "loading";
  const { pipeline } = await import("@huggingface/transformers");
  return pipeline("feature-extraction", model, {
    dtype: "q8",
    device: "cpu",
    session_options: {
      intraOpNumThreads: 1,
      interOpNumThreads: 1,
      enableCpuMemArena: false,
    },
  });
}
async function run(inputs, scope) {
  const engine = await (encoder ??= load().catch((err) => {
    hfState = "unavailable";
    encoder = undefined;
    throw err;
  }));
  const keys = inputs.map((s) =>
    createHash("sha256")
      .update(JSON.stringify([scope, s]))
      .digest("hex"),
  );
  const out = keys.map((key, i) => (i ? vectors.get(key) : null));
  const missing = out.flatMap((v, i) => (v ? [] : [i]));
  for (let j = 0; j < missing.length; j += 4) {
    const batch = missing.slice(j, j + 4);
    const result = await engine(
      batch.map((i) => inputs[i]),
      { pooling: "mean", normalize: true },
    );
    result.tolist().forEach((vec, k) => {
      const i = batch[k];
      out[i] = vec;
      if (i) {
        if (vectors.size >= 1200) vectors.delete(vectors.keys().next().value);
        vectors.set(keys[i], vec);
      }
    });
  }
  hfState = "ready";
  return out;
}
export async function miniLM(inputs, scope) {
  if (waiting >= 3) throw Error("Encoder busy");
  waiting++;
  const finish = track(model, "local");
  const task = queue.then(() => run(inputs, scope));
  queue = task.catch(() => {}).finally(() => waiting--);
  let timer;
  try {
    const out = await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("Encoder timeout")), 18000);
      }),
    ]);
    finish({ promptTokenCount: 0, totalTokenCount: 0 });
    return out;
  } catch (e) {
    finish(null, true);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
