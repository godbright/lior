import { gist } from "../lib/gist.ts";
import { describe, expect, it } from "vitest";
import { excerpt, highlight, likePattern, searchTerms } from "../lib/search.ts";

describe("search helpers", () => {
  it("splits a query into terms", () => {
    expect(searchTerms('  Login #auth "rate limit" login ')).toEqual(["login", "auth", "rate limit"]);
    expect(searchTerms(undefined)).toEqual([]);
    expect(searchTerms("a b c d e f g h i j")).toHaveLength(8);
  });
  it("treats LIKE wildcards literally", () => {
    expect(likePattern("50%_a\\b")).toBe("%50\\%\\_a\\\\b%");
  });
  it("marks matches without treating the query as a pattern", () => {
    expect(highlight("a.b axb", ["a.b"])).toEqual([{ text: "a.b", match: true }, { text: " axb", match: false }]);
    expect(highlight("text", [])).toEqual([{ text: "text", match: false }]);
  });
  it("quotes the body only for terms the card does not show", () => {
    expect(excerpt(["Login fix"], "## Why\nSessions expired early.", ["login"])).toBeUndefined();
    expect(excerpt(["Login fix"], "## Why\nSessions expired early.", ["login", "expired"])).toBe("Why Sessions expired early.");
  });
});

describe("gist", () => {
  it("takes the first real words of a file, as plain text", () => {
    const readme = "# App\n\n[![build](b.svg)](ci)\n<p align=\"center\"></p>\n\n```\nnpm i\n```\n\n| a | b |\n\n- A **small** [tool](x.md) for `things`.\n";
    expect(gist(readme)).toBe("A small tool for things.");
    expect(gist("# Only a heading\n")).toBe("");
    expect(gist("word ".repeat(100), 22)).toBe("word word word word…");
  });
});
