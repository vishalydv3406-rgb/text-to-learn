import mongoose from "mongoose";
import { createHash } from "node:crypto";
const hash = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
const name = "ttl_semantic_v1";
export let atlasStatus = "local";
const collection = () => mongoose.connection.db.collection("lesson_vectors");
export async function initAtlas() {
  if (
    !process.env.MONGO_URI?.includes("mongodb.net") ||
    process.env.ATLAS_SEARCH === "false"
  )
    return;
  atlasStatus = "initializing";
  try {
    const db = collection();
    await db.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
    atlasStatus = "persistent";
    const indexes = await db.listSearchIndexes().toArray();
    if (!indexes.some((i) => i.name === name))
      await db.createSearchIndex({
        name,
        type: "vectorSearch",
        definition: {
          fields: [
            {
              type: "vector",
              path: "embedding",
              numDimensions: 256,
              similarity: "cosine",
            },
            { type: "filter", path: "scope" },
          ],
        },
      });
    atlasStatus = "indexed";
    const probe = Array(256).fill(0);
    probe[0] = 1;
    const timer = setInterval(async () => {
      try {
        const rows = await db.listSearchIndexes(name).toArray();
        if (rows[0]?.queryable) {
          await db
            .aggregate([
              {
                $vectorSearch: {
                  index: name,
                  path: "embedding",
                  queryVector: probe,
                  filter: { scope: "health" },
                  limit: 1,
                  numCandidates: 10,
                },
              },
            ])
            .toArray();
          atlasStatus = "ready";
          clearInterval(timer);
        }
      } catch {}
    }, 10000);
    timer.unref();
    setTimeout(() => clearInterval(timer), 300000).unref();
  } catch (e) {
    console.warn("Vector index unavailable", e.name, e.code);
  }
}
export function vectorScope(c, texts) {
  return hash([
    c.owner,
    String(c._id),
    process.env.EMBEDDING_MODEL || "gemini-embedding-001",
    texts,
  ]);
}
export async function persistent(c, texts, embed) {
  const scope = vectorScope(c, texts.slice(1));
  const direct = () => embed(texts, String(c._id));
  if (!c.owner || !["persistent", "indexed", "ready"].includes(atlasStatus))
    return { values: await direct() };
  const db = collection();
  let stored;
  try {
    stored = await db.find({ scope }, { maxTimeMS: 3000 }).toArray();
  } catch {
    return { values: await direct() };
  }
  const values = Array(texts.length);
  for (const d of stored) values[d.position] = d.embedding;
  const missing = texts.map((_, i) => i).filter((i) => !values[i]);
  const fresh = await embed(
    missing.map((i) => texts[i]),
    String(c._id),
  );
  missing.forEach((i, j) => (values[i] = fresh[j]));
  try {
    if (missing.length > 1)
      await db.bulkWrite(
        missing
          .slice(1)
          .map((position) => ({
            updateOne: {
              filter: { _id: scope + "-" + position },
              update: {
                $set: {
                  position,
                  scope,
                  course: String(c._id),
                  embedding: values[position],
                  expires: new Date(Date.now() + 30 * 86400000),
                },
              },
              upsert: true,
            },
          })),
      );
    if (atlasStatus !== "persistent") {
      const matches = await db
        .aggregate(
          [
            {
              $vectorSearch: {
                index: name,
                path: "embedding",
                filter: { scope },
                queryVector: values[0],
                numCandidates: 160,
                limit: 8,
              },
            },
            { $project: { position: 1, scope: 1 } },
          ],
          { maxTimeMS: 4000 },
        )
        .toArray();
      if (
        matches.length === Math.min(8, texts.length - 1) &&
        matches.every((x) => x.scope === scope)
      ) {
        atlasStatus = "ready";
        return { values, positions: new Set(matches.map((x) => x.position)) };
      }
    }
  } catch (e) {
    console.warn("Vector search fallback", e.name, e.code);
  }
  return { values };
}
export async function clearVectors(id) {
  if (atlasStatus !== "local")
    await collection()
      .deleteMany({ course: String(id) })
      .catch(() => console.warn("Vector cleanup pending TTL"));
}
