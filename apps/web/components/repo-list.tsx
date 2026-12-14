"use client";

import Link from "next/link";
import { useState } from "react";

interface Repo { id: number; name: string; docs: number; pages: number; recent: number; hasRule: boolean; hasHook: boolean; synced: string }

const setUp = (repo: Repo) => repo.docs > 0 || repo.hasRule || repo.hasHook;

function Status({ repo }: { repo: Repo }) {
  const [label, tone] = repo.hasRule && repo.hasHook ? ["Ready", "text-success"]
    : repo.hasRule ? ["Hook missing", "text-warning"]
    : repo.hasHook ? ["CLAUDE.md rule missing", "text-warning"]
    : ["Not set up", "text-muted"];
  return <span className={`badge ${tone}`}>{label}</span>;
}

/** Repos in use come first; an account with many repos should not bury them. */
export function RepoList({ repos }: { repos: Repo[] }) {
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const active = repos.filter(setUp).sort((a, b) => b.recent - a.recent || b.docs - a.docs || a.name.localeCompare(b.name));
  const rest = repos.filter((r) => !setUp(r));
  const term = find.trim().toLowerCase();
  const shown = term
    ? [...active, ...rest].filter((r) => r.name.toLowerCase().includes(term))
    : all ? [...active, ...rest] : active;

  return (
    <section className="card p-0">
      {repos.length > 8 && (
        <div className="border-b border-border p-3">
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Find among ${repos.length} repos`} aria-label="Find a repo" className="input w-full" />
        </div>
      )}
      <ul className="divide-y divide-border">
        {shown.map((repo) => (
          <li key={repo.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
              {repo.docs > 0 || repo.pages > 0 ? (
                <Link href={`/?repo=${encodeURIComponent(repo.name)}`} className="font-semibold break-words text-link">{repo.name}</Link>
              ) : (
                <span className="font-semibold break-words">{repo.name}</span>
              )}
              <div className="text-[13px] text-muted">
                {repo.docs > 0 ? `${repo.docs} session doc${repo.docs > 1 ? "s" : ""}, ${repo.recent} this week` : "No session docs"}
                {repo.pages > 0 && ` · ${repo.pages} repo file${repo.pages > 1 ? "s" : ""}`} · synced {repo.synced}
              </div>
            </div>
            <Status repo={repo} />
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-3 text-muted">{term ? "No repo has that name." : "No repo is set up yet. Follow the steps below."}</li>
        )}
      </ul>
      {!term && rest.length > 0 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="w-full cursor-pointer border-t border-border px-4 py-3 text-left text-sm font-semibold text-link hover:bg-subtle">
          {all ? "Hide repos that are not set up" : `Show ${rest.length} repo${rest.length > 1 ? "s" : ""} not set up`}
        </button>
      )}
    </section>
  );
}
