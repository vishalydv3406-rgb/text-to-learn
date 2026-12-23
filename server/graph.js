import { passages } from "../shared/tutor.js";
import { randomUUID } from "node:crypto";

// Passage -> shared concept -> passage. Only send opaque IDs to Neo4j.
const common = new Set(
  "this that what when from which with have your into these those more than then they their where will using used example each also should before after change happens result predict value snippet again course lesson first would about".split(
    " ",
  ),
);
function edgesFor(docs, count) {
  const terms = new Map();
  docs.forEach((d, i) => {
    for (const word of new Set([...d.heading, ...d.words])) {
      if (common.has(word) || word.length < 4 || /^\d+$/.test(word)) continue;
      if (!terms.has(word)) terms.set(word, []);
      terms.get(word).push(i);
    }
  });
  const links = [];
  for (const [term, ids] of terms) {
    if (ids.length < 2 || ids.length > Math.max(3, docs.length * 0.25))
      continue;
    for (const from of ids.filter((i) => i < count)) {
      for (const to of ids) {
        if (to < count || docs[from].index === docs[to].index) continue;
        const weight =
          (1 +
            Number(docs[to].heading.includes(term)) +
            Number(docs[from].heading.includes(term))) /
          ids.length;
        links.push({ from, to, term, weight });
      }
    }
  }
  return links.sort((a, b) => b.weight - a.weight).slice(0, 240);
}
let driver;
async function traverse(edges) {
  const neo = (await import("neo4j-driver")).default;
  driver ??= neo.driver(
    process.env.NEO4J_URI,
    neo.auth.basic(
      process.env.NEO4J_USER || "neo4j",
      process.env.NEO4J_PASSWORD,
    ),
    { connectionTimeout: 2500, connectionAcquisitionTimeout: 3500 },
  );
  const session = driver.session({
    database: process.env.NEO4J_DATABASE || "neo4j",
  });
  try {
    // A disposable subgraph keeps documents and user identities out of the database.
    const tx = session.beginTransaction({ timeout: 4000 });
    const args = {
      run: randomUUID(),
      edges: edges.map(({ from, to, weight }, i) => ({ from, to, weight, i })),
    };
    await tx.run(
      `UNWIND $edges AS e
      MERGE (a:TTLChunk {requestId:$run, idx:e.from})
      MERGE (b:TTLChunk {requestId:$run, idx:e.to})
      CREATE (a)-[:MENTIONS]->(:TTLConcept {edge:e.i, weight:e.weight})-[:CONNECTS]->(b)`,
      args,
    );
    const rows = await tx.run(
      `MATCH (a:TTLChunk {requestId:$run})-[:MENTIONS]->(c:TTLConcept)-[:CONNECTS]->(b:TTLChunk {requestId:$run})
      RETURN b.idx AS idx,sum(c.weight) AS score ORDER BY score DESC, idx LIMIT 2`,
      { run: args.run },
    );
    await tx.rollback();
    return rows.records.map((r) => Number(r.get("idx")));
  } finally {
    await session.close();
  }
}
export async function expandGraph(
  course,
  seeds,
  remote = process.env.NEO4J_URI && process.env.NEO4J_PASSWORD
    ? traverse
    : null,
) {
  const all = passages(course);
  const key = (d) => JSON.stringify([d.index, d.passage]);
  const byText = new Map(all.map((d) => [key(d), d]));
  seeds = seeds.map((d) => byText.get(key(d))).filter(Boolean);
  const keys = new Set(seeds.map((d) => d.passage));
  const docs = [
    ...seeds.slice(0, 2),
    ...all.filter((d) => !keys.has(d.passage)),
    ...seeds.slice(2),
  ];
  if (!seeds.length) return { sources: [], backend: "No evidence" };
  const edges = edgesFor(docs, Math.min(2, seeds.length));
  let ids,
    backend = "In-app graph";
  if (remote && edges.length) {
    try {
      ids = await remote(edges);
      backend = "Neo4j";
    } catch {
      backend = "In-app graph (Neo4j unavailable)";
    }
  }
  if (!ids) {
    const scores = new Map();
    for (const { to, weight } of edges)
      scores.set(to, (scores.get(to) || 0) + weight);
    ids = [...scores.keys()].sort(
      (a, b) => scores.get(b) - scores.get(a) || a - b,
    );
  }
  const sources = seeds.slice(0, 2);
  for (const id of ids) {
    const link = edges.find((e) => e.to === id);
    if (!link || sources.some((d) => d.index === docs[id].index)) continue;
    sources.push({
      ...docs[id],
      via: { title: docs[link.from].title, term: link.term },
    });
    if (sources.length === 4) break;
  }
  for (const d of seeds)
    if (sources.length < 4 && !sources.some((x) => x.passage === d.passage))
      sources.push(d);
  return {
    sources: sources.map(({ index, title, passage, via }) => ({
      index,
      title,
      passage,
      via,
    })),
    backend,
  };
}
