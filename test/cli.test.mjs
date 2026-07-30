import { test } from "node:test";
import assert from "node:assert/strict";
import { runForce } from "./helpers.mjs";

test("no command prints usage and exits 1", () => {
  const r = runForce([]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /usage: force/);
});

test("unknown command names the offending command and exits 1", () => {
  const r = runForce(["bogus"]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /unknown command: bogus/);
});
