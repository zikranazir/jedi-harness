import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHolocron } from "../plugins/jedi-harness/scripts/lib/holocron.mjs";

test("parses key = value pairs and trims whitespace", () => {
  const cfg = parseHolocron("verify  =  make verify\nstate = archives.json\n");
  assert.equal(cfg.verify, "make verify");
  assert.equal(cfg.state, "archives.json");
});

test("ignores comments and blank lines", () => {
  const cfg = parseHolocron("# a comment\n\nverify = make test   # trailing\n");
  assert.equal(cfg.verify, "make test");
});

test("supplies defaults for keys that are absent", () => {
  const cfg = parseHolocron("verify = make verify\n");
  assert.equal(cfg.state, "archives.json");
  assert.equal(cfg.main_branch, "main");
  assert.equal(cfg.autonomy, "hold_position");
  assert.equal(cfg.squadron_max, "4");
});

test("keeps a value containing an equals sign intact", () => {
  const cfg = parseHolocron('verify_quick = pytest -k "a=b"\n');
  assert.equal(cfg.verify_quick, 'pytest -k "a=b"');
});
