// Each answer costs money: stop a stuck client or a script from running up a bill.
const PER_MINUTE = 20;
const recent = new Map<string, number[]>();

export function allow(owner: string, now = Date.now()): boolean {
  const times = (recent.get(owner) ?? []).filter((t) => now - t < 60_000);
  const ok = times.length < PER_MINUTE;
  if (ok) times.push(now);
  recent.set(owner, times);
  return ok;
}
