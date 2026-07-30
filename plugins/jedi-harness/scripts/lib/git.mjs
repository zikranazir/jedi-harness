import { spawnSync } from "node:child_process";

export function git(root, args) {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return {
    code: r.status ?? 1,
    stdout: (r.stdout ?? "").trim(),
    stderr: (r.stderr ?? "").trim(),
  };
}

export function headSha(root) {
  const r = git(root, ["rev-parse", "HEAD"]);
  if (r.code !== 0) throw new Error(`not a git repository: ${root}`);
  return r.stdout;
}

export function isAncestor(root, sha, ref = "HEAD") {
  return git(root, ["merge-base", "--is-ancestor", sha, ref]).code === 0;
}

export function changedSince(root, sha) {
  const r = git(root, ["diff", "--name-only", `${sha}..HEAD`]);
  if (r.code !== 0 || !r.stdout) return [];
  return r.stdout.split("\n").filter(Boolean);
}
