import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FORCE = path.join(
  HERE,
  "..",
  "plugins",
  "jedi-harness",
  "scripts",
  "force.mjs",
);

export function runForce(args, { cwd, env = {} } = {}) {
  const r = spawnSync(process.execPath, [FORCE, ...args], {
    cwd: cwd ?? process.cwd(),
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

export function writeFiles(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(
      full,
      typeof content === "string" ? content : JSON.stringify(content, null, 2),
    );
  }
}

export function makeRepo(files = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "jedi-"));
  const git = (...args) => spawnSync("git", args, { cwd: root });
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  writeFiles(root, files);
  git("add", "-A");
  git("commit", "-qm", "init");
  return root;
}

export function commitAll(root, message = "change") {
  spawnSync("git", ["add", "-A"], { cwd: root });
  spawnSync("git", ["commit", "-qm", message], { cwd: root });
  return spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).stdout.trim();
}
