const dayMs = 86400000;
export function analyticsRange(from: unknown, to: unknown, days: unknown, now = Date.now()) {
  const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
  const today = Date.parse(iso(now)),
    first = today - 365 * dayMs;
  const parse = (s: unknown) => {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return NaN;
    const t = Date.parse(s);
    return Number.isFinite(t) && iso(t) === s ? t : NaN;
  };
  let end = today,
    start =
      days === "all" ? first : today - ([7, 30, 90, 365].includes(Number(days)) ? Number(days) - 1 : 29) * dayMs;
  if (!days && parse(from) >= first && parse(to) <= today && parse(from) <= parse(to)) {
    start = parse(from);
    end = parse(to);
  }
  const size = (end - start) / dayMs + 1,
    previous = start - size * dayMs;
  return {
    first: iso(first),
    today: iso(today),
    start: iso(start),
    end: iso(end),
    since: iso(previous < first ? start : previous),
    compare: previous >= first,
    dates: Array.from({ length: size }, (_, i) => iso(start + i * dayMs)),
  };
}
export function ranking(rows: { subject: string; hits: number; kind: string }[], kind: string) {
  const counts = new Map<string, number>();
  for (const row of rows)
    if (row.kind === kind) counts.set(row.subject, (counts.get(row.subject) || 0) + row.hits);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
}
export function changes(a: unknown, b: unknown, path = ""): { path: string; before: string; after: string }[] {
  if (Object.is(a, b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") {
    const left = a as Record<string, unknown>,
      right = b as Record<string, unknown>;
    return Array.from(new Set([...Object.keys(left), ...Object.keys(right)])).flatMap((k) =>
      changes(left[k], right[k], path ? path + "." + k : k),
    );
  }
  const format = (x: unknown) => (typeof x === "string" ? x : (JSON.stringify(x) ?? "—"));
  return [{ path, before: format(a), after: format(b) }];
}
