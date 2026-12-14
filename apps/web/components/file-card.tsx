import Link from "next/link";
import { dayLabel, pageHref, timeOf } from "@/lib/format";
import { gist } from "@/lib/gist";
import type { FileView } from "@/lib/queries";
import { excerpt } from "@/lib/search";
import { Mark } from "./mark";

/** A repo's own file in a list, laid out like a session. */
export function FileCard({ file, terms = [], showDay = false }: { file: FileView; terms?: string[]; showDay?: boolean }) {
  const summary = gist(file.body);
  const around = excerpt([file.title, file.path, summary], file.body, terms);

  return (
    <article className="card relative hover:bg-subtle">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>{file.repo}</span>
        <span>{showDay ? `${dayLabel(file.date)}, ${timeOf(file.date)}` : timeOf(file.date)}</span>
        <span className="badge ml-auto">doc</span>
      </div>
      <h3 className="mt-1.5 text-lg font-semibold break-words">
        {/* The stretched link makes the whole card clickable. */}
        <Link href={pageHref(file)} className="after:absolute after:inset-0"><Mark text={file.title} terms={terms} /></Link>
      </h3>
      {summary && <p className="break-words"><Mark text={summary} terms={terms} /></p>}
      {around && <p className="mt-1 text-sm break-words text-muted"><Mark text={around} terms={terms} /></p>}
      <p className="mt-2 font-mono text-sm break-all text-muted"><Mark text={file.path} terms={terms} /></p>
    </article>
  );
}
