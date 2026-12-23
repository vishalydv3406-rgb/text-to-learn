import test from "node:test";
import assert from "node:assert/strict";
import { eligible, viewGame, play, execute } from "../server/extensions.js";
import { vectorScope } from "../server/atlas.js";
import { verificationId } from "../client/src/verification.js";

test("incomplete public verification links never open the issue form", () => {
  const id = "ab3f280c-32ee-4e5d-b812-bd341abc5e8b";
  for (const path of ["/verify", "/verify/", "/verify/unknown", "/verify/" + id + "/extra"])
    assert.equal(verificationId(path), null);
  assert.equal(verificationId("/verify/" + id), id);
  assert.equal(verificationId("/verify/" + id + "/"), id);
  assert.equal(verificationId("/course/sample0"), undefined);
});
const q = {
  question: "Capital of France?",
  options: ["Paris", "London"],
  answer: 0,
  explanation: "Paris is the capital.",
};
function game() {
  return {
    players: new Map([
      ["Ada", { name: "Player 1", score: 0 }],
      ["Bob", { name: "Player 2", score: 0 }],
    ]),
    questions: [q, q],
    round: -1,
    host: "Ada",
    picks: new Map(),
  };
}
test("live games hide solutions, restrict controls and score each player once", () => {
  const g = game();
  assert.equal(play(g, "Bob", "next"), false);
  assert.equal(play(g, "Ada", "next"), true);
  assert.equal(viewGame(g, "Bob").answer, undefined);
  assert.equal(play(g, "Eve", "answer", 0), false);
  assert.equal(play(g, "Bob", "answer", 0), true);
  assert.equal(play(g, "Bob", "answer", 1), false);
  assert.equal(play(g, "Ada", "answer", 1), true);
  assert.equal(viewGame(g, "Ada").count, 2);
  assert.equal(play(g, "Ada", "next"), true);
  const result = viewGame(g, "Bob");
  assert.equal(result.board[0].name, "Player 2");
  assert.equal(result.board[0].score, 1);
  assert.equal(result.last.answer, "Paris");
  assert.equal(result.answered, false);
  assert.equal(play(g, "Bob", "answer", 4), false);
  play(g, "Ada", "next");
  assert.equal(play(g, "Ada", "next"), false);
});
test("certificate needs every completed lesson and every correct answer", () => {
  const c = {
    modules: [{ lessons: [{ quiz: [q, q] }] }],
    done: [],
    learning: { q0_0: { correct: true } },
  };
  assert.equal(eligible(c), false);
  c.done = [0];
  assert.equal(eligible(c), false);
  c.learning.q0_1 = { correct: true };
  assert.equal(eligible(c), true);
  c.modules[0].lessons.push({});
  assert.equal(eligible(c), false);
});
test("persistent vector scopes change with owner, course, and source text", () => {
  const c = { owner: "A", _id: "1" },
    id = vectorScope(c, ["book"]);
  assert.notEqual(id, vectorScope({ ...c, owner: "B" }, ["book"]));
  assert.notEqual(id, vectorScope({ ...c, _id: "2" }, ["book"]));
  assert.notEqual(id, vectorScope(c, ["book 2"]));
  assert.equal(id, vectorScope(c, ["book"]));
});
test("compiler rejects unapproved submissions and disallowed language types before transmission", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}),
  );
  const input = {
    code: "print(1)",
    language: "python",
    stdin: "",
    consent: false,
  };
  await assert.rejects(execute(input));
  await assert.rejects(execute({ ...input, language: "shell", consent: true }));
  await assert.rejects(
    execute({ ...input, code: "mongodb://example", consent: true }),
  );
  assert.equal(fetch.mock.callCount(), 0);
});
test("compiler uses fixed hosts and requests no saved code", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://wandbox.org/api/compile.json");
    assert.equal(JSON.parse(opts.body).save, false);
    return Response.json({ program_message: "ok", status: "0" });
  });
  assert.equal(
    (
      await execute({
        code: 'print("ok")',
        language: "python",
        stdin: "",
        consent: true,
      })
    ).output,
    "ok",
  );
});
