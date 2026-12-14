// Doc dates are local wall-clock time, so they are formatted as UTC to avoid shifting.
const asUtc = (date: string) => new Date(`${date.replace(" ", "T")}Z`);
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(asUtc(date));

export const dayOf = (date: string) => date.slice(0, 10);
export const timeOf = (date: string) => date.slice(11, 16);
export const dayLabel = (date: string) => format(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const shortDay = (date: string) => format(date, { day: "numeric", month: "short" });
export const longDate = (date: string) => format(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const sessionHref = (row: { repoId: number; file: string }) =>
  `/sessions/${row.repoId}/${encodeURIComponent(row.file)}`;
export const pageHref = (row: { repoId: number; path: string }) =>
  `/library/${row.repoId}/${row.path.split("/").map(encodeURIComponent).join("/")}`;
export const isUrl = (value: string) => /^https?:\/\//i.test(value);
export function prLabel(pr: string) {
  const number = isUrl(pr) ? /\/pull\/(\d+)/.exec(pr)?.[1] : pr.replace(/^#/, "");
  return number ? `PR #${number}` : "PR link";
}
