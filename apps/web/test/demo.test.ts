import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { generate } from "../../../demo/generate.mjs";
import { readRepo } from "../lib/read-repo.ts";

const folder = mkdtempSync(join(tmpdir(), "lior-demo-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("demo data", () => {
  it("reads without problems, set up and dated in the past weeks", async () => {
    const now = new Date();
    generate(folder, now);
    let sessions = 0;
    for (const name of ["billing-api", "web-app", "auth-service"]) {
      const found = await readRepo(join(folder, name), -1, name);
      expect(found.problems).toEqual([]);
      expect(found).toMatchObject({ hasHook: true, hasRule: true });
      expect(found.pages.length).toBeGreaterThan(1);
      for (const row of found.rows) {
        const age = (now.getTime() - new Date(row.date).getTime()) / 86_400_000;
        expect(age).toBeGreaterThanOrEqual(0);
        expect(age).toBeLessThan(30);
      }
      sessions += found.rows.length;
    }
    expect(sessions).toBe(13);
  });
});
