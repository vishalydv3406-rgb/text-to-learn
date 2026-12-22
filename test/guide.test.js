import test from "node:test";
import assert from "node:assert/strict";
import { retrieve, respond } from "../shared/tutor.js";
const guide = {
  focus: "Stars",
  introduction: "Stars emit light",
  concepts: [
    { title: "Asterism", detail: "Asterisms are recognizable patterns." },
  ],
  steps: [{ title: "Orient", detail: "Observe the horizon." }],
  decision: { question: "Overcast?", yes: "Wait.", no: "Proceed." },
  example: "Find Orion",
  solution: "Look for a row.",
  picture: { caption: "Three dots depict the belt." },
  pitfall: "Avoid streetlights.",
};
const course = {
  modules: [
    {
      lessons: [
        {
          title: "Sky",
          text: "Observe stars.",
          guide,
          quiz: [{ answer: "unrelatedquiz" }],
        },
      ],
    },
  ],
};
test("Retrieves visual concepts, decisions and illustration captions", () => {
  for (const term of ["asterism", "overcast", "belt", "streetlights"])
    assert.equal(retrieve(course, term)[0].index, 0);
  assert.deepEqual(retrieve(course, "unrelatedquiz"), []);
});
test("Cites a visual guide verbatim", async () => {
  const r = await respond(course, "asterism", 0, async () => ({
    answer: "A pattern.",
    evidence: [{ id: 0, quote: "Asterisms are recognizable patterns." }],
  }));
  assert.equal(r.sources[0].title, "Sky");
  assert.equal(r.mode, "Gemini · Course sources");
});
