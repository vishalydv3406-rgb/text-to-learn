import { createHash } from "node:crypto";
import { cosine } from "./retrieval.js";
import { passages, restricted } from "../shared/tutor.js";
const store = new Map();
const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const clean = (q) =>
  q
    .toLowerCase()
    .trim()
    .replace(/[?.!]+$/, "")
    .replace(
      /^(?:what (?:is|are)|explain|how does) (?:the )?(.+?)(?: work)?$/,
      "$1",
    );
export function answerCache(course, q, current) {
  const key = hash([
    course.owner,
    course._id,
    course.level,
    current,
    process.env.GEMINI_MODEL,
    passages(course).map(({ title, index, passage }) => [
      title,
      index,
      passage,
    ]),
  ]);
  const query = clean(q),
    exact = hash(q);
  const available = () =>
    (store.get(key) || []).filter((row) => row.until > Date.now());
  const safe = !restricted(q) && q.trim() && q.length <= 500;
  return {
    get(vector) {
      if (!safe) return;
      return available().find(
        (r) =>
          r.exact === exact ||
          (vector &&
            r.vector &&
            cosine(vector, r.vector) >= 0.92 &&
            compatible(query, r.query)),
      )?.result;
    },
    put(vector, result) {
      if (
        !safe ||
        result.mode !== "Gemini · Course sources" ||
        !result.sources?.length
      )
        return;
      if (store.size >= 250 && !store.has(key))
        store.delete(store.keys().next().value);
      store.set(
        key,
        [
          {
            vector,
            result: structuredClone(result),
            query,
            exact,
            until: Date.now() + 1800000,
          },
          ...available(),
        ].slice(0, 12),
      );
    },
  };
}
function compatible(a, b) {
  if (a === b) return true;
  const terms = (s) => s.match(/[\p{L}\p{N}+#]+/gu) || [];
  const critical = (s) =>
    terms(s).filter((t) =>
      /\d|^(no|not|without|except|never|false|less|more|before|after|increase|decrease)$/.test(
        t,
      ),
    );
  if (JSON.stringify(critical(a)) !== JSON.stringify(critical(b))) return false;
  const x = new Set(terms(a)),
    y = new Set(terms(b));
  return (
    x.size >= 3 &&
    [...x].filter((t) => y.has(t)).length / Math.max(x.size, y.size) >= 0.8
  );
}
