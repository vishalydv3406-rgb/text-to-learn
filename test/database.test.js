import { test } from "node:test";
import assert from "node:assert/strict";
import { atlasSeedList } from "../server/database.js";
const uri =
  "mongodb+srv://learner:demo%40pass@cluster.test.mongodb.net/text_to_learn?retryWrites=true";
const records = (host, type) =>
  type === "TXT"
    ? [{ Strings: ["authSource=admin&replicaSet=sample"] }]
    : [{ NameTarget: "node.test.mongodb.net", Port: 27017 }];
test("Atlas fallback keeps TLS, encoded credentials and driver options", () => {
  assert.equal(
    atlasSeedList(uri, records),
    "mongodb://learner:demo%40pass@node.test.mongodb.net:27017/text_to_learn?authSource=admin&replicaSet=sample&retryWrites=true&tls=true",
  );
});
test("Atlas fallback rejects targets outside the cluster domain", () => {
  assert.throws(() =>
    atlasSeedList(uri, () => [{ NameTarget: "example.com", Port: 27017 }]),
  );
});
