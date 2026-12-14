import { parse as parseYaml } from "yaml";
import { z } from "zod";

export const SECTIONS = [
  "What changed",
  "Why",
  "Decisions made",
  "How to verify",
  "Open questions",
] as const;
export type Section = (typeof SECTIONS)[number];

const MAX_BYTES = 1024 * 1024;

const text = z.string().trim().min(1);
const list = z.array(text);
// Local time, as written by the template; an offset is accepted too.
const dateTime = z.union([
  z.iso.datetime({ local: true, offset: true }),
  z.iso.date(),
]);

const required = { title: text, date: dateTime, summary: text };

const optional = {
  goal: text,
  feature: text,
  author: text,
  type: z.enum(["feature", "fix", "refactor", "docs", "chore", "spike"]),
  status: z.enum(["done", "partial", "abandoned"]),
  verified: z.enum(["tested", "partly", "untested"]),
  tags: list,
  areas: list,
  files: list,
  branch: text,
  commit: text,
  pr: text,
  session_id: text,
};

type Fields<T extends Record<string, z.ZodType>> = { [K in keyof T]: z.infer<T[K]> };

export type SessionDoc = Fields<typeof required> &
  Partial<Fields<typeof optional>> & {
    path: string;
    body: string;
    sections: Partial<Record<Section, string>>;
  };

export type ParseResult =
  | { ok: true; doc: SessionDoc; warnings: string[] }
  | { ok: false; path: string; errors: string[] };

/** Parses one session doc. Never throws: doc content is untrusted. */
export function parseSessionDoc(path: string, source: string): ParseResult {
  const fail = (...errors: string[]): ParseResult => ({ ok: false, path, errors });

  if (Buffer.byteLength(source) > MAX_BYTES) return fail("file is larger than 1 MB");

  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(
    source.replace(/^﻿/, ""),
  );
  if (!match) return fail("missing front matter");
  const [, frontMatter = "", body = ""] = match;

  let data: unknown;
  try {
    // failsafe keeps every value a string, so commit hashes are not read as numbers.
    data = parseYaml(frontMatter, { schema: "failsafe" });
  } catch (error) {
    return fail(`invalid YAML: ${(error as Error).message.split("\n")[0]}`);
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return fail("front matter is not a set of fields");
  }
  const raw = data as Record<string, unknown>;

  const fields: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const [name, schema] of Object.entries(required)) {
    const result = schema.safeParse(raw[name]);
    if (result.success) fields[name] = result.data;
    else errors.push(`${name} is missing or invalid`);
  }
  if (errors.length) return fail(...errors);

  for (const [name, schema] of Object.entries(optional)) {
    const value = raw[name];
    if (value === undefined || value === "") continue;
    const result = schema.safeParse(value);
    if (result.success) fields[name] = result.data;
    else warnings.push(`${name} is invalid and was ignored`);
  }

  return {
    ok: true,
    doc: { ...fields, path, body, sections: splitSections(body) } as SessionDoc,
    warnings,
  };
}

/** The known `##` sections of a doc body. */
export function splitSections(body: string): Partial<Record<Section, string>> {
  const found = new Map<Section, string[]>();
  let current: string[] | undefined;
  let fence: string | undefined;

  for (const line of body.split(/\r?\n/)) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence)) fence = undefined;
    }
    const heading = fence ? undefined : /^##\s+(.+?)\s*$/.exec(line)?.[1];
    if (heading) {
      const name = SECTIONS.find((s) => s.toLowerCase() === heading.toLowerCase());
      current = name ? [] : undefined;
      if (name && current) found.set(name, current);
      continue;
    }
    current?.push(line);
  }

  return Object.fromEntries(
    [...found].map(([name, lines]) => [name, lines.join("\n").trim()]),
  );
}
