import { spawnSync } from "node:child_process";
import { headSha } from "./git.mjs";

export function tail(text, lines = 20) {
  return text.trimEnd().split("\n").slice(-lines).join("\n");
}

export function runVerification(root, commands) {
  let combined = "";
  for (const command of commands) {
    const r = spawnSync(command, {
      cwd: root,
      shell: true,
      encoding: "utf8",
    });
    combined += (r.stdout ?? "") + (r.stderr ?? "");
    const code = r.status ?? 1;
    if (code !== 0) {
      return { ok: false, command, exit_code: code, tail: tail(combined) };
    }
  }
  return {
    ok: true,
    command: commands.join(" && "),
    exit_code: 0,
    tail: tail(combined),
  };
}

export function grantPassing(root, feature, result) {
  feature.status = "passing";
  feature.evidence = {
    command: result.command,
    exit_code: 0,
    tail: result.tail,
    sha: headSha(root),
    at: new Date().toISOString(),
  };
}
