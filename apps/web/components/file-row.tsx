import Link from "next/link";
import { dayLabel, pageHref } from "@/lib/format";
import type { FileView } from "@/lib/queries";
import { excerpt } from "@/lib/search";
import { Mark } from "./mark";

/** A repo's own file in a list: slimmer than a session, which has more to say. */
export function FileRow({ file, terms = [], showDay = false }: { file: FileView; terms?: string[]; showDay?: boolean }) {
  const found = excerpt([file.title, file.path], file.body, terms);
  return (
    <article className="relative rounded-control border border-border px-4 py-2.5 hover:bg-subtle">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold break-words">
          <Link href={pageHref(file)} className="after:absolute after:inset-0"><Mark text={file.title} terms={terms} /></Link>
        </h3>
        <span className="font-mono text-xs break-all text-muted">
          {file.repo.split("/").pop()} / <Mark text={file.path} terms={terms} />
          {showDay && ` · ${dayLabel(file.date)}`}
        </span>
      </div>
      {found && <p className="text-sm break-words text-muted"><Mark text={found} terms={terms} /></p>}
    </article>
  );
}
