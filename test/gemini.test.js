import { test } from "node:test";
import assert from "node:assert/strict";
import { outline, enrich, tutorAnswer } from "../server/services.js";
test("Tutor retries a temporary failure once but never replays quota errors", async (t) => {
  const statuses = [503, 200, 429];
  t.mock.method(globalThis, "fetch", async () => {
    const status = statuses.shift();
    return status === 200
      ? Response.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      answer: "Study the moon",
                      evidence: [],
                    }),
                  },
                ],
              },
            },
          ],
        })
      : new Response("", { status });
  });
  assert.equal((await tutorAnswer("Moon", [])).answer, "Study the moon");
  await assert.rejects(tutorAnswer("Moon", []), { providerStatus: 429 });
  assert.equal(statuses.length, 0);
});
test("Gemini preserves learner intent across outline and lesson requests", async (t) => {
  const topic = "Astronomy for a garden telescope";
  let requests = [];
  const module = {
    title: "Optics",
    lessons: ["Light", "Lenses", "Focus"].map((title) => ({ title })),
  };
  const quiz = {
    question: "What bends light?",
    options: ["a", "b", "c", "d"],
    answer: 1,
    explanation: "Refraction",
  };
  const lesson = {
    objectives: ["Focus"],
    topics: ["Lenses"],
    text: "Example",
    exercise: "Practice",
    code: "",
    query: "telescope",
    hinglish: "Example",
    quiz: Array(4).fill(quiz),
  };
  const results = [
    {
      title: "Astronomy",
      description: "Observe",
      tags: ["sky"],
      modules: Array(3).fill(module),
    },
    lesson,
    {
      complete: true,
      consistent: true,
      readable: true,
      levelAligned: true,
      advice: "Check the example.",
      claims: [{ sentence: 0, status: "unsupported", source: -1, quote: "" }],
    },
    { ...lesson, quiz: [] },
  ];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    assert.ok(body.generationConfig.responseJsonSchema.properties);
    if (requests.length === 3)
      assert.match(body.contents[0].parts[0].text, /Review this Beginner/);
    else assert.ok(body.contents[0].parts[0].text.includes(topic));
    return Response.json({
      candidates: [
        { content: { parts: [{ text: JSON.stringify(results.shift()) }] } },
      ],
    });
  });
  const course = await outline({ topic, level: "Beginner", size: 3 });
  assert.equal((await enrich(course, 0, 1)).title, "Lenses");
  await assert.rejects(enrich(course, 0, 2), { name: "ZodError" });
  assert.equal(requests.length, 4);
});
