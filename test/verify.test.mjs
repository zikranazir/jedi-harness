import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tail,
  runVerification,
} from "../plugins/jedi-harness/scripts/lib/verify.mjs";
import { makeRepo, runForce } from "./helpers.mjs";
import { loadArchives } from "../plugins/jedi-harness/scripts/lib/archives.mjs";

const NODE = process.execPath;

function feature(over = {}) {
  return {
    id: "F-001",
    title: "t",
    user_visible_behavior: "b",
    verification: [`"${NODE}" -e "console.log('12 passed'); process.exit(0)"`],
    status: "not_started",
    evidence: null,
    ...over,
  };
}

test("tail keeps only the last N lines", () => {
  assert.equal(tail("a\nb\nc\nd", 2), "c\nd");
});

test("runVerification reports success and captures output", () => {
  const root = makeRepo({ "a.txt": "one" });
  const result = runVerification(root, [
    `"${NODE}" -e "console.log('ok'); process.exit(0)"`,
  ]);
  assert.equal(result.ok, true);
  assert.equal(result.exit_code, 0);
  assert.match(result.tail, /ok/);
});

test("runVerification stops at the first failing command", () => {
  const root = makeRepo({ "a.txt": "one" });
  const result = runVerification(root, [
    `"${NODE}" -e "process.exit(3)"`,
    `"${NODE}" -e "console.log('never'); process.exit(0)"`,
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.exit_code, 3);
  assert.doesNotMatch(result.tail, /never/);
});

test("force verify grants passing and records evidence bound to HEAD", () => {
  const root = makeRepo({
    ".holocron": "state = archives.json\n",
    "archives.json": { features: [feature()] },
  });
  const r = runForce(["verify", "F-001"], { env: { FORCE_ROOT: root } });
  assert.equal(r.code, 0);

  const f = loadArchives(root).features[0];
  assert.equal(f.status, "passing");
  assert.equal(f.evidence.exit_code, 0);
  assert.match(f.evidence.tail, /12 passed/);
  assert.match(f.evidence.sha, /^[0-9a-f]{40}$/);
  assert.match(f.evidence.at, /^\d{4}-\d{2}-\d{2}T/);
});

test("force verify leaves status untouched when verification fails", () => {
  const root = makeRepo({
    ".holocron": "state = archives.json\n",
    "archives.json": {
      features: [feature({ verification: [`"${NODE}" -e "process.exit(1)"`] })],
    },
  });
  const r = runForce(["verify", "F-001"], { env: { FORCE_ROOT: root } });
  assert.equal(r.code, 1);

  const f = loadArchives(root).features[0];
  assert.equal(f.status, "not_started");
  assert.equal(f.evidence, null);
  assert.match(f.notes ?? "", /exited 1/);
});

test("force verify refuses an unknown id", () => {
  const root = makeRepo({
    ".holocron": "state = archives.json\n",
    "archives.json": { features: [feature()] },
  });
  const r = runForce(["verify", "F-404"], { env: { FORCE_ROOT: root } });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /no feature with id F-404/);
});
