/** The opening words of a Markdown file, as plain text: what a session's summary is to a session. */
export function gist(body: string, max = 180): string {
  const paragraphs = body
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, "") // code blocks
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>\n]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images and badges
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their words
    .split(/\n\s*\n/);
  for (const paragraph of paragraphs) {
    const text = paragraph
      .split("\n")
      // Headings, tables and rules say nothing on their own.
      .filter((line) => !/^\s*(#|\||[-=*_]{3,}\s*$)/.test(line))
      .map((line) => line.replace(/^\s*(>|[-*+]\s|\d+\.\s)\s*/, ""))
      .join(" ")
      .replace(/[*`[\]]|__/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (/\p{L}{2}/u.test(text)) return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text;
  }
  return "";
}
