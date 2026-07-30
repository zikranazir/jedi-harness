import { test } from "node:test";
import assert from "node:assert/strict";
import { checkIntegrity } from "../plugins/jedi-harness/scripts/lib/check.mjs";
import { makeRepo, writeFiles, commitAll, runForce } from "./helpers.mjs";
import { headSha } from "../plugins/jedi-harness/scripts/lib/git.mjs";

function passing(sha, over = {}) {
  return {
    id: "F-001",
    title: "t",
    user_visible_behavior: "b",
    verification: ["true"],
    status: "passing",
    evidence: {
      command: "true",
      exit_code: 0,
      tail: "ok",
      sha,
      at: "2026-07-30T00:00:00Z",
    },
    ...over,
  };
}

test("a passing feature with valid evidence produces no errors", () => {
  const root = makeRepo({ "a.txt": "one" });
  const archives = { features: [passing(headSha(root))] };
  assert.deepEqual(checkIntegrity(root, archives), []);
});

test("passing without evidence is an error", () => {
  const root = makeRepo({ "a.txt": "one" });
  const archives = { features: [passing(headSha(root), { evidence: null })] };
  const errors = checkIntegrity(root, archives);
  assert.match(errors[0], /F-001: status is passing but evidence is missing/);
});

test("evidence with a non-zero exit code is an error", () => {
  const root = makeRepo({ "a.txt": "one" });
  const f = passing(headSha(root));
  f.evidence.exit_code = 1;
  const errors = checkIntegrity(root, { features: [f] });
  assert.match(errors[0], /evidence\.exit_code is 1, not 0/);
});

test("evidence pointing at a sha outside history is an error", () => {
  const root = makeRepo({ "a.txt": "one" });
  const errors = checkIntegrity(root, { features: [passing("0".repeat(40))] });
  assert.match(errors[0], /is not an ancestor of HEAD/);
});

test("a missing evidence field is named specifically", () => {
  const root = makeRepo({ "a.txt": "one" });
  const f = passing(headSha(root));
  delete f.evidence.tail;
  const errors = checkIntegrity(root, { features: [f] });
  assert.match(errors[0], /evidence\.tail is missing/);
});

test("force check exits 0 on a clean archive and 1 on a dirty one", () => {
  const root = makeRepo({ ".holocron": "state = archives.json\n" });
  const sha = headSha(root);
  writeFiles(root, { "archives.json": { features: [passing(sha)] } });
  commitAll(root, "add archives");
  const clean = runForce(["check"], { env: { FORCE_ROOT: root } });
  assert.equal(clean.code, 0);

  writeFiles(root, {
    "archives.json": { features: [passing(sha, { evidence: null })] },
  });
  const dirty = runForce(["check"], { env: { FORCE_ROOT: root } });
  assert.equal(dirty.code, 1);
  assert.match(dirty.stderr, /evidence is missing/);
});
