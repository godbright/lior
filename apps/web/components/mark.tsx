import { highlight } from "@/lib/search";

export function Mark({ text, terms }: { text: string; terms: string[] }) {
  return highlight(text, terms).map((piece, i) =>
    piece.match ? (
      <mark key={i} className="rounded-sm bg-accent/35 text-inherit">{piece.text}</mark>
    ) : (
      piece.text
    ),
  );
}
