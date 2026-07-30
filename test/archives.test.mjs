import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loadArchives,
  saveArchives,
  findFeature,
  validateShape,
} from "../plugins/jedi-harness/scripts/lib/archives.mjs";
import { makeRepo } from "./helpers.mjs";

function feature(over = {}) {
  return {
    id: "F-001",
    title: "t",
    user_visible_behavior: "b",
    verification: ["true"],
    status: "not_started",
    evidence: null,
    ...over,
  };
}

test("round-trips an archive through save and load", () => {
  const root = makeRepo({ "archives.json": { features: [feature()] } });
  const archives = loadArchives(root);
  archives.features[0].status = "active";
  saveArchives(root, archives);
  assert.equal(loadArchives(root).features[0].status, "active");
});

test("findFeature returns the entry or null", () => {
  const archives = { features: [feature()] };
  assert.equal(findFeature(archives, "F-001").id, "F-001");
  assert.equal(findFeature(archives, "F-404"), null);
});

test("validateShape accepts a well-formed archive", () => {
  assert.deepEqual(validateShape({ features: [feature()] }), []);
});

test("validateShape rejects duplicate ids", () => {
  const errors = validateShape({ features: [feature(), feature()] });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /duplicate feature id: F-001/);
});

test("validateShape rejects an unknown status", () => {
  const errors = validateShape({ features: [feature({ status: "done" })] });
  assert.match(errors[0], /invalid status "done"/);
});

test("validateShape rejects empty verification", () => {
  const errors = validateShape({ features: [feature({ verification: [] })] });
  assert.match(errors[0], /verification must be a non-empty array/);
});

test("validateShape rejects a dep that names no known feature", () => {
  const errors = validateShape({ features: [feature({ deps: ["F-999"] })] });
  assert.match(errors[0], /unknown dep "F-999"/);
});

test("loadArchives explains itself when the file is missing", () => {
  const root = makeRepo({ "readme.md": "hi" });
  assert.throws(() => loadArchives(root), /archives\.json not found/);
});
