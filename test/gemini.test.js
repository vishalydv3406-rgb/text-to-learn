import { test } from "node:test";
import assert from "node:assert/strict";
import { outline, enrich } from "../server/services.js";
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
    { ...lesson, quiz: [] },
  ];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    assert.ok(body.generationConfig.responseJsonSchema.properties);
    assert.ok(body.contents[0].parts[0].text.includes(topic));
    return Response.json({
      candidates: [
        { content: { parts: [{ text: JSON.stringify(results.shift()) }] } },
      ],
    });
  });
  const course = await outline({ topic, level: "Beginner", size: 3 });
  assert.equal((await enrich(course, 0, 1)).title, "Lenses");
  await assert.rejects(enrich(course, 0, 2), { name: "ZodError" });
  assert.equal(requests.length, 3);
});
