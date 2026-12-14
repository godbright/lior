import { splitSections } from "@lior/schema";

/** The entries of a doc section: its bullets, or the whole text if it has none. */
export function entries(section: string | undefined): string[] {
  const found: string[] = [];
  for (const line of (section ?? "").split("\n")) {
    const bullet = /^(?:[-*+]|\d+\.)\s+(.*)/.exec(line);
    if (bullet) found.push(bullet[1]!.trim());
    else if (line.trim() && found.length && /^\s/.test(line)) found[found.length - 1] += ` ${line.trim()}`;
    else if (line.trim()) found.push(line.trim());
  }
  return found.filter((text) => text && !/^none\.?$/i.test(text));
}

/** The folder a file is in, at most three levels deep; a file at the root stands for itself. */
export function folderOf(path: string): string {
  const parts = path.replace(/^\.\//, "").split("/").filter(Boolean);
  if (parts.length < 2) return parts[0] ?? path;
  return `${parts.slice(0, -1).slice(0, 3).join("/")}/`;
}

export function summarise<T extends { body: string; files: string[] }>(rows: T[]) {
  const decisions: { text: string; from: T }[] = [];
  const questions: { text: string; from: T }[] = [];
  const folders = new Map<string, number>();
  for (const from of rows) {
    const sections = splitSections(from.body);
    decisions.push(...entries(sections["Decisions made"]).map((text) => ({ text, from })));
    questions.push(...entries(sections["Open questions"]).map((text) => ({ text, from })));
    for (const file of from.files) folders.set(folderOf(file), (folders.get(folderOf(file)) ?? 0) + 1);
  }
  const landed = [...folders].map(([folder, changes]) => ({ folder, changes }));
  landed.sort((a, b) => b.changes - a.changes || a.folder.localeCompare(b.folder));
  return { decisions, questions, landed: landed.slice(0, 8) };
}
