import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const STATUSES = ["not_started", "active", "blocked", "passing"];

export function loadArchives(root, stateFile = "archives.json") {
  const file = path.join(root, stateFile);
  if (!existsSync(file)) {
    throw new Error(`${stateFile} not found in ${root} — run /temple first`);
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

export function saveArchives(root, archives, stateFile = "archives.json") {
  const file = path.join(root, stateFile);
  writeFileSync(file, JSON.stringify(archives, null, 2) + "\n");
}

export function findFeature(archives, id) {
  return (archives.features ?? []).find((f) => f.id === id) ?? null;
}

export function validateShape(archives) {
  const features = archives.features;
  if (!Array.isArray(features)) return ["features must be an array"];

  const errors = [];
  const ids = new Set();
  for (const f of features) {
    if (!f.id) {
      errors.push("a feature is missing its id");
      continue;
    }
    if (ids.has(f.id)) errors.push(`duplicate feature id: ${f.id}`);
    ids.add(f.id);
    if (!STATUSES.includes(f.status)) {
      errors.push(`${f.id}: invalid status "${f.status}"`);
    }
    if (!Array.isArray(f.verification) || f.verification.length === 0) {
      errors.push(`${f.id}: verification must be a non-empty array`);
    }
  }
  for (const f of features) {
    for (const dep of f.deps ?? []) {
      if (!ids.has(dep)) errors.push(`${f.id}: unknown dep "${dep}"`);
    }
  }
  return errors;
}
