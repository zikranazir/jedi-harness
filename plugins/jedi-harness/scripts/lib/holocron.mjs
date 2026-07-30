import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const DEFAULTS = {
  verify: "",
  verify_quick: "",
  lint_edit: "",
  state: "archives.json",
  main_branch: "main",
  autonomy: "hold_position",
  squadron_max: "4",
};

export function parseHolocron(text) {
  const config = { ...DEFAULTS };
  for (const rawLine of text.split("\n")) {
    // Strip comments only at line start or after whitespace, so a "#" inside
    // a command string survives.
    const line = rawLine.replace(/(^|\s)#.*$/, "").trim();
    if (!line) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!key) continue;
    config[key] = line.slice(eq + 1).trim();
  }
  return config;
}

export function loadHolocron(root) {
  const file = path.join(root, ".holocron");
  if (!existsSync(file)) {
    throw new Error(`.holocron not found in ${root} — run /temple first`);
  }
  return parseHolocron(readFileSync(file, "utf8"));
}
