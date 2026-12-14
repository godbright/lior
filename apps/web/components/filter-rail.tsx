import Link from "next/link";
import { filterHref } from "@/lib/filter-params";
import { FILTERS, type facets, type Filters } from "@/lib/queries";

const TITLES = { repo: "Repo", type: "Type", status: "Status", author: "Author", tag: "Tags" };

export function FilterRail({ path, filters, options }: { path: string; filters: Filters; options: Awaited<ReturnType<typeof facets>> }) {
  const filtered = Object.keys(filters).length > 0;
  return (
    // Beside the list it stays put, and scrolls by itself if it is taller than the screen.
    <aside aria-label="Filters" className="space-y-5 md:sticky md:-ml-3 md:pl-3 md:top-4 md:max-h-[calc(100dvh-2rem)] md:self-start md:overflow-y-auto">
      {filtered && <Link href="/" className="block text-link underline">{filters.q ? "Clear search and filters" : "Clear filters"}</Link>}
      {FILTERS.map((key) => options[key].length > 0 && (
        <div key={key}>
          <div className="label mb-1.5">{TITLES[key]}</div>
          {/* Every repo is listed, so a long list scrolls in place. */}
          <div className="-ml-3 flex max-h-72 flex-wrap gap-1 overflow-y-auto">
            {options[key].map(({ value, n }) => {
              const active = filters[key] === value;
              return (
                <Link
                  key={value}
                  href={filterHref(path, { ...filters, [key]: active ? undefined : value })}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-control px-3 py-1.5 text-sm font-medium ${active ? "bg-accent text-on-accent" : "text-muted hover:bg-subtle"}`}
                >
                  {key === "repo" ? value.split("/").pop() : value} <span className="opacity-70">{n}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </aside>
  );
}
