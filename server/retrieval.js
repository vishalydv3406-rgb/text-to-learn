import { persistent } from "./atlas.js";
import { track } from "./quality.js";
import { createHash } from "node:crypto";
import { passages, retrieve, restricted } from "../shared/tutor.js";

const cache = new Map();
const hash = (s) => createHash("sha256").update(s).digest("hex");
export function cosine(a, b) {
  let dot = 0,
    x = 0,
    y = 0;
  if (a.length !== b.length) return 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    x += a[i] ** 2;
    y += b[i] ** 2;
  }
  return dot / Math.sqrt(x * y) || 0;
}
async function vectors(inputs, scope) {
  const model =
    "models/" + (process.env.EMBEDDING_MODEL || "gemini-embedding-001");
  const keys = inputs.map((s) => hash(JSON.stringify([model, scope, s])));
  const found = keys.map((k) => cache.get(k));
  const missing = inputs.map((_, i) => i).filter((i) => !found[i]);
  for (let p = 0; p < missing.length; p += 48) {
    const batch = missing.slice(p, p + 48);
    const finish = track(model, "embedding");
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/" +
        model +
        ":batchEmbedContents",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          requests: batch.map((i) => ({
            model,
            content: { parts: [{ text: inputs[i] }] },
            taskType: i ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY",
            outputDimensionality: 256,
          })),
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!r.ok) {
      finish(null, true);
      throw Error("Embeddings unavailable");
    }
    const { embeddings, usageMetadata } = await r.json();
    finish(usageMetadata);
    batch.forEach((i, j) => {
      const v = embeddings[j].values;
      if (!v?.length) throw Error("Missing vector");
      found[i] = v;
      if (i) {
        if (cache.size >= 1800) cache.delete(cache.keys().next().value);
        cache.set(keys[i], v);
      }
    });
  }
  return found;
}
export async function hybrid(course, q, current, embed = vectors) {
  const lexical = retrieve(course, q, current);
  const all = [
    ...new Map(passages(course).map((d) => [d.passage, d])).values(),
  ];
  if (!all.length || restricted(q))
    return { sources: [], method: "No evidence" };
  try {
    const texts = [q, ...all.map((d) => d.title + "\n" + d.passage)];
    const { values, positions } =
      embed === vectors
        ? await persistent(course, texts, embed)
        : { values: await embed(texts, String(course._id)) };
    const [query, ...vecs] = values;
    const semantic = all
      .map((d, i) => ({
        d,
        sim: !positions || positions.has(i + 1) ? cosine(query, vecs[i]) : 0,
      }))
      .filter((x) => x.sim >= 0.54)
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 8);
    const ranked = new Map();
    function add({ title, index, passage }, score) {
      const prev = ranked.get(passage);
      ranked.set(passage, {
        title,
        index,
        passage,
        score: (prev?.score || 0) + score,
      });
    }
    lexical.forEach((d, i) => add(d, 1 / (5 + i)));
    semantic.forEach(({ d, sim }, i) => add(d, sim / (4 + i)));
    const result = [...ranked.values()].sort((a, b) => b.score - a.score);
    const unique = new Set();
    const diverse = result.filter((d) => {
      if (unique.has(d.index)) return false;
      unique.add(d.index);
      return true;
    });
    return {
      sources: [
        ...diverse.slice(0, 2),
        ...result.filter((x) => !diverse.slice(0, 2).includes(x)),
      ].slice(0, 4),
      method: positions ? "BM25 + Atlas Vector Search" : "BM25 + vectors",
      vector: query,
    };
  } catch {
    return { sources: lexical, method: "Keyword fallback" };
  }
}
