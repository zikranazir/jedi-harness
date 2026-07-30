import { headSha, changedSince } from "./git.mjs";

export function pickNext(features) {
  const passing = new Set(
    features.filter((f) => f.status === "passing").map((f) => f.id),
  );
  const eligible = features.find(
    (f) =>
      f.status === "not_started" &&
      (f.deps ?? []).every((dep) => passing.has(dep)),
  );
  return eligible?.id ?? null;
}

function touches(paths, changedFiles) {
  return changedFiles.filter((file) =>
    paths.some(
      (p) => file === p || file.startsWith(p.endsWith("/") ? p : `${p}/`),
    ),
  );
}

export function deriveStatus(root, archives) {
  const features = archives.features ?? [];
  const head = headSha(root);

  const counts = { not_started: 0, active: 0, blocked: 0, passing: 0 };
  for (const f of features) counts[f.status] = (counts[f.status] ?? 0) + 1;

  const stale = [];
  for (const f of features) {
    if (f.status !== "passing") continue;
    const sha = f.evidence?.sha;
    if (!sha || sha === head) continue;
    const paths = f.paths ?? [];
    if (paths.length === 0) continue;
    const changed = touches(paths, changedSince(root, sha));
    if (changed.length > 0) stale.push({ id: f.id, sha, changed });
  }

  return {
    head,
    counts,
    total: features.length,
    backPressure: features.length - counts.passing,
    stale,
    inFlight: features.filter((f) => f.status === "active").map((f) => f.id),
    next: pickNext(features),
  };
}

export function formatStatus(state, errors = []) {
  const lines = [
    `head: ${state.head}`,
    `back-pressure: ${state.backPressure} of ${state.total} features not passing`,
    `in flight: ${state.inFlight.length ? state.inFlight.join(", ") : "none"}`,
    `next: ${state.next ?? "none"}`,
  ];
  for (const s of state.stale) {
    lines.push(
      `STALE: ${s.id} passing at ${s.sha.slice(0, 7)}, but ${s.changed.join(", ")} changed since`,
    );
  }
  for (const e of errors) lines.push(`INTEGRITY: ${e}`);
  return lines.join("\n") + "\n";
}
