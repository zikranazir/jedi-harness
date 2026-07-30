import { test } from "node:test";
import assert from "node:assert/strict";
import {
  headSha,
  isAncestor,
  changedSince,
} from "../plugins/jedi-harness/scripts/lib/git.mjs";
import { makeRepo, writeFiles, commitAll } from "./helpers.mjs";

test("headSha returns a 40-character sha", () => {
  const root = makeRepo({ "a.txt": "one" });
  assert.match(headSha(root), /^[0-9a-f]{40}$/);
});

test("isAncestor is true for an earlier commit, false for a foreign sha", () => {
  const root = makeRepo({ "a.txt": "one" });
  const first = headSha(root);
  writeFiles(root, { "a.txt": "two" });
  commitAll(root, "second");
  assert.equal(isAncestor(root, first), true);
  assert.equal(isAncestor(root, "0".repeat(40)), false);
});

test("changedSince lists files touched after the given sha", () => {
  const root = makeRepo({ "src/a.txt": "one", "src/b.txt": "keep" });
  const first = headSha(root);
  writeFiles(root, { "src/a.txt": "two" });
  commitAll(root, "second");
  assert.deepEqual(changedSince(root, first), ["src/a.txt"]);
});

test("changedSince returns an empty list when nothing moved", () => {
  const root = makeRepo({ "a.txt": "one" });
  assert.deepEqual(changedSince(root, headSha(root)), []);
});
