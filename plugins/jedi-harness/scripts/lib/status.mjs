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
