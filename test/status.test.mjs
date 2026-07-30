import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveStatus } from "../plugins/jedi-harness/scripts/lib/status.mjs";
import { headSha } from "../plugins/jedi-harness/scripts/lib/git.mjs";
import { makeRepo, writeFiles, commitAll, runForce } from "./helpers.mjs";

function f(id, status, over = {}) {
  return {
    id,
    title: id,
    user_visible_behavior: "b",
    verification: ["true"],
    status,
    evidence: null,
    ...over,
  };
}

function evidenceAt(sha) {
  return {
    command: "true",
    exit_code: 0,
    tail: "ok",
    sha,
    at: "2026-07-30T00:00:00Z",
  };
}

test("counts statuses and computes back-pressure", () => {
  const root = makeRepo({ "a.txt": "one" });
  const state = deriveStatus(root, {
    features: [
      f("F-001", "passing", { evidence: evidenceAt(headSha(root)) }),
      f("F-002", "not_started"),
    ],
  });
  assert.equal(state.total, 2);
  assert.equal(state.counts.passing, 1);
  assert.equal(state.backPressure, 1);
  assert.equal(state.next, "F-002");
});

test("lists active features as in flight", () => {
  const root = makeRepo({ "a.txt": "one" });
  const state = deriveStatus(root, { features: [f("F-001", "active")] });
  assert.deepEqual(state.inFlight, ["F-001"]);
});

test("flags a passing feature as stale when a path under it changed", () => {
  const root = makeRepo({ "src/a.txt": "one", "src/b.txt": "keep" });
  const sha = headSha(root);
  writeFiles(root, { "src/a.txt": "two" });
  commitAll(root, "touch a");

  const state = deriveStatus(root, {
    features: [
      f("F-001", "passing", {
        paths: ["src/a.txt"],
        evidence: evidenceAt(sha),
      }),
    ],
  });
  assert.equal(state.stale.length, 1);
  assert.equal(state.stale[0].id, "F-001");
  assert.deepEqual(state.stale[0].changed, ["src/a.txt"]);
});

test("does not flag stale when the changed file is outside the feature's paths", () => {
  const root = makeRepo({ "src/a.txt": "one", "src/b.txt": "keep" });
  const sha = headSha(root);
  writeFiles(root, { "src/b.txt": "changed" });
  commitAll(root, "touch b");

  const state = deriveStatus(root, {
    features: [
      f("F-001", "passing", {
        paths: ["src/a.txt"],
        evidence: evidenceAt(sha),
      }),
    ],
  });
  assert.deepEqual(state.stale, []);
});

test("treats a path entry as a directory prefix", () => {
  const root = makeRepo({ "src/deep/a.txt": "one" });
  const sha = headSha(root);
  writeFiles(root, { "src/deep/a.txt": "two" });
  commitAll(root, "touch deep");

  const state = deriveStatus(root, {
    features: [
      f("F-001", "passing", { paths: ["src/deep"], evidence: evidenceAt(sha) }),
    ],
  });
  assert.equal(state.stale.length, 1);
});

test("force status prints back-pressure, next, and STALE lines", () => {
  const root = makeRepo({
    ".holocron": "state = archives.json\n",
    "src/a.txt": "one",
  });
  const sha = headSha(root);
  writeFiles(root, {
    "archives.json": {
      features: [
        f("F-001", "passing", {
          paths: ["src/a.txt"],
          evidence: evidenceAt(sha),
        }),
        f("F-002", "not_started"),
      ],
    },
    "src/a.txt": "two",
  });
  commitAll(root, "second");

  const r = runForce(["status"], { env: { FORCE_ROOT: root } });
  assert.equal(r.code, 0);
  assert.match(r.stdout, /back-pressure: 1 of 2/);
  assert.match(r.stdout, /next: F-002/);
  assert.match(r.stdout, /STALE: F-001/);
});
