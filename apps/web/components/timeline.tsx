import { dayLabel, dayOf } from "@/lib/format";
import type { Item } from "@/lib/queries";
import { FileCard } from "./file-card";
import { SessionCard } from "./session-card";

/** Docs under the day they belong to, on a line with a dot at each date. */
export function Timeline({ rows, terms }: { rows: Item[]; terms?: string[] }) {
  const days = new Map<string, Item[]>();
  for (const row of rows) days.set(dayOf(row.date), [...(days.get(dayOf(row.date)) ?? []), row]);

  return (
    <div>
      {[...days].map(([day, entries]) => (
        <section
          key={day}
          aria-label={dayLabel(entries[0]!.date)}
          // The line runs from this day's dot down to the next one.
          className="relative pb-4 pl-7 before:absolute before:top-4 before:-bottom-2 before:left-[5px] before:w-px before:bg-border last:pb-0 last:before:bottom-0"
        >
          {/* Stays at the top while this day's docs scroll past. */}
          <h2 className="label sticky top-0 z-10 -ml-7 mb-2 bg-bg py-2 pl-7">
            <span aria-hidden="true" className="absolute top-1/2 left-0 size-[11px] -translate-y-1/2 rounded-full bg-accent ring-4 ring-bg" />
            {dayLabel(entries[0]!.date)}
          </h2>
          <div className="space-y-3">
            {entries.map((row) => row.kind === "session"
              ? <SessionCard key={`${row.repoId}/${row.file}`} row={row} terms={terms} />
              : <FileCard key={`${row.repoId}:${row.path}`} file={row} terms={terms} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
