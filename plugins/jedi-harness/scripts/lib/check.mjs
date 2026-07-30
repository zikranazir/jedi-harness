import { validateShape } from "./archives.mjs";
import { isAncestor } from "./git.mjs";

const EVIDENCE_FIELDS = ["command", "exit_code", "tail", "sha", "at"];

export function checkIntegrity(root, archives) {
  const errors = validateShape(archives);

  for (const f of archives.features ?? []) {
    if (f.status !== "passing") continue;

    const evidence = f.evidence;
    if (!evidence) {
      errors.push(`${f.id}: status is passing but evidence is missing`);
      continue;
    }
    for (const field of EVIDENCE_FIELDS) {
      if (evidence[field] === undefined || evidence[field] === null) {
        errors.push(`${f.id}: evidence.${field} is missing`);
      }
    }
    if (evidence.exit_code !== undefined && evidence.exit_code !== 0) {
      errors.push(`${f.id}: evidence.exit_code is ${evidence.exit_code}, not 0`);
    }
    if (evidence.sha && !isAncestor(root, evidence.sha)) {
      errors.push(
        `${f.id}: evidence.sha ${evidence.sha} is not an ancestor of HEAD`,
      );
    }
  }
  return errors;
}
