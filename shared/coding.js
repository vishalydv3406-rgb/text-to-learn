import { restricted } from "./tutor.js";
export const languages = {
  "C++": "cpp",
  Python: "py",
  Java: "java",
  JavaScript: "js",
};
export function languageOf(text, fallback = "C++") {
  if (/\bc\+\+|\bcpp\b/i.test(text)) return "C++";
  if (/\bpython(?:3)?\b/i.test(text)) return "Python";
  if (/\b(?:javascript|js|node\.?js)\b/i.test(text)) return "JavaScript";
  if (/\bjava\b/i.test(text)) return "Java";
  return fallback;
}
export function multi(text) {
  return (
    /\b(?:multi(?:ple)?[\s-]*s(?:ource|oruce|ouce|orce)s?|many sources)\b/i.test(
      text,
    ) && /\b(?:bfs|breadth[ -]first(?: search)?)\b/i.test(text)
  );
}
export function standardBfs(text) {
  return (
    multi(text) &&
    !/\b(?:matrix|grid|weighted|directed|maze|infection|spread|nearest (?:one|zero)|2d|leetcode|oranges|walls|obstacles|path reconstruction|diagonal|debug|fix|01|0-1|pseudocode)\b/i.test(
      text,
    )
  );
}
export function codingTopic(text) {
  return /\b(?:bfs|dfs|breadth.first|depth.first|dijkstra|kruskal|prim's|binary search|dynamic programming|data structures?|algorithms?|dsa|recursion|backtracking|segment tree|linked list|two pointers|sliding window|topological sort|merge sort|quick ?sort|disjoint set|graph traversal|programming|leetcode|competitive coding|python|javascript|cpp|java)\b|c\+\+/i.test(
    text,
  );
}
export function wantsCode(text) {
  if (
    !text.trim() ||
    restricted(text) ||
    /\b(?:no|without|skip|avoid|do not (?:give|show|include)) (?:any )?code\b|intuition only|hints? only|only hints?|pseudocode only/i.test(
      text,
    )
  )
    return false;
  return (
    multi(text) ||
    /\b(?:code|coding|implement(?:ation)?|source code|snippet|write a program|in (?:cpp|python3?|javascript|java))\b|in c\+\+/i.test(
      text,
    ) ||
    (codingTopic(
      text.replace(/\b(?:java|python|javascript|cpp)\b|c\+\+/gi, ""),
    ) &&
      !/\b(?:why|prove|theory|definition|difference|quiz|compare|which|proof|history|vs)\b/i.test(
        text,
      ))
  );
}
export function codeQuery(text, previous = "", topic = "") {
  const follow =
    /^(?:can|you|please|now|also|give|me|the|show|its|it|for|this|that|in|a|write|full|provide|source|and|code|implementation|program|solution|cpp|c\+\+|python3?|java|javascript|js|same|of|with|example|dry run|algorithm)$/i;
  // Only use the earlier question for an elliptical follow-up.
  const words = text
    .toLowerCase()
    .replace(/dry run/g, "example")
    .replace(/[,.?!]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const simple = words.every((word) =>
    follow.test(word.length < 32 ? word : "_"),
  );
  return (
    simple && (previous || topic) ? text + " — " + (previous || topic) : text
  ).slice(0, 500);
}
export const sample = "7 5 2\n1 2\n2 3\n3 4\n4 5\n5 6\n1 5";
export function simulate(input) {
  const tokens = input.trim().split(/\s+/);
  if (!tokens.every((x) => /^\d+$/.test(x)))
    throw Error("Use whole numbers only.");
  const [n, m, k, ...data] = tokens.map(Number);
  if (!(n >= 1 && n <= 30 && m >= 0 && m <= 100 && k >= 1 && k <= 30))
    throw Error("Use 1–30 vertices, 0–100 edges and 1–30 sources.");
  if (data.length !== 2 * m + k || data.some((v) => v < 1 || v > n))
    throw Error("Enter m pairs followed by k source IDs, all between 1 and n.");
  const g = Array.from({ length: n + 1 }, () => []);
  for (let i = 0; i < 2 * m; i += 2) {
    const u = data[i],
      v = data[i + 1];
    g[u].push(v);
    g[v].push(u);
  }
  const q = [...new Set(data.slice(2 * m))],
    d = Array(n + 1).fill(-1);
  q.forEach((s) => (d[s] = 0));
  const frames = [];
  const save = (label) =>
    frames.push({ label, queue: [...q], dist: d.slice(1) });
  save("Start all sources at distance 0");
  while (q.length) {
    const u = q.shift(),
      added = [];
    for (const v of g[u])
      if (d[v] === -1) {
        d[v] = d[u] + 1;
        q.push(v);
        added.push(v);
      }
    save(
      "Visit " +
        u +
        (added.length
          ? " · enqueue " + added.join(", ")
          : " · no new neighbors"),
    );
  }
  return frames;
}
