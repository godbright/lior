import Link from "next/link";
import { dayLabel, isUrl, prLabel, sessionHref, timeOf } from "@/lib/format";
import type { SessionView } from "@/lib/queries";
import { excerpt } from "@/lib/search";
import { Badges } from "./badges";
import { Mark } from "./mark";
import { Verified } from "./verified";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One session in a list. With `terms`, matches are highlighted and explained. */
export function SessionCard({ row, terms = [], showDay = false }: { row: SessionView; terms?: string[]; showDay?: boolean }) {
  const paths = terms.length ? row.files.filter((f) => terms.some((t) => f.toLowerCase().includes(t))) : [];
  const shown = [row.title, row.summary, row.goal ?? "", row.author ?? "", ...row.tags, ...row.files];
  const around = excerpt(shown, row.body, terms);
  const time = timeOf(row.date) === "00:00" ? "" : timeOf(row.date);

  return (
    <article className="card relative hover:bg-subtle">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted [&>.badge]:order-last [&>.badge]:ml-auto">
        <Badges row={row} />
        <Verified value={row.verified} />
        {showDay ? <span>{dayLabel(row.date)}{time && `, ${time}`}</span> : time && <span>{time}</span>}
        {row.author && <span><Mark text={row.author} terms={terms} /></span>}
        <span>{plural(row.files.length, "file")}</span>
        {row.openQuestions > 0 && <span className="text-warning">{row.openQuestions} open</span>}
      </div>
      <h3 className="mt-1.5 text-lg font-semibold">
        {/* The stretched link makes the whole card clickable. */}
        <Link href={sessionHref(row)} className="after:absolute after:inset-0"><Mark text={row.title} terms={terms} /></Link>
      </h3>
      {row.goal && <p className="text-sm text-muted">Goal: <Mark text={row.goal} terms={terms} /></p>}
      <p><Mark text={row.summary} terms={terms} /></p>
      {around && <p className="mt-1 text-sm break-words text-muted"><Mark text={around} terms={terms} /></p>}
      {paths.length > 0 && (
        <p className="mt-1 text-sm break-all text-muted">
          Path match:{" "}
          {paths.slice(0, 3).map((path) => <code key={path} className="mr-2 font-mono"><Mark text={path} terms={terms} /></code>)}
          {paths.length > 3 && `and ${paths.length - 3} more`}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {row.tags.map((tag) => <span key={tag} className="font-mono text-muted">#<Mark text={tag} terms={terms} /></span>)}
        {row.pr && (
          <span className="relative ml-auto">
            {isUrl(row.pr) ? <a href={row.pr} className="text-link underline">{prLabel(row.pr)}</a> : prLabel(row.pr)}
          </span>
        )}
      </div>
    </article>
  );
}
