import { test } from "node:test";
import assert from "node:assert/strict";
import { pickNext } from "../plugins/jedi-harness/scripts/lib/status.mjs";
import { makeRepo, runForce } from "./helpers.mjs";

function f(id, status, deps = []) {
  return {
    id,
    title: id,
    user_visible_behavior: "b",
    verification: ["true"],
    status,
    deps,
    evidence: null,
  };
}

test("picks the first not_started feature in array order", () => {
  assert.equal(
    pickNext([
      f("F-001", "passing"),
      f("F-002", "not_started"),
      f("F-003", "not_started"),
    ]),
    "F-002",
  );
});

test("skips a feature whose dep is not passing", () => {
  assert.equal(
    pickNext([
      f("F-001", "active"),
      f("F-002", "not_started", ["F-001"]),
      f("F-003", "not_started"),
    ]),
    "F-003",
  );
});

test("returns null when nothing is eligible", () => {
  assert.equal(pickNext([f("F-001", "passing")]), null);
});

test("force next prints the id, or a completion line when none remain", () => {
  const root = makeRepo({
    ".holocron": "state = archives.json\n",
    "archives.json": {
      features: [f("F-001", "passing"), f("F-002", "not_started")],
    },
  });
  const r = runForce(["next"], { env: { FORCE_ROOT: root } });
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^F-002$/m);

  const done = makeRepo({
    ".holocron": "state = archives.json\n",
    "archives.json": { features: [f("F-001", "passing")] },
  });
  const r2 = runForce(["next"], { env: { FORCE_ROOT: done } });
  assert.equal(r2.code, 0);
  assert.match(r2.stdout, /no eligible feature/);
});
