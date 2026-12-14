"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Answer } from "./answer";
import { shortDay } from "@/lib/format";

interface Source { title: string; repo: string; date?: string; path?: string; href: string }
interface Reply { question: string; text: string; sources: Source[]; model: string; note?: string; error?: string; done: boolean }
interface Listing { models: { id: string; label: string }[]; preferred?: string; error?: string }
export interface Vendor { id: string; label: string }

const SUGGESTED = ["What changed last week?", "What is still open?", "What has not been tested?"];

// Only the choice of model is remembered; conversations are not stored.
const remember = (value: string) => { try { localStorage.setItem("lior.model", value); } catch {} };
const recall = () => { try { return localStorage.getItem("lior.model") ?? ""; } catch { return ""; } };

export function AskChat({ vendors, repos, pinned }: { vendors: Vendor[]; repos: string[]; pinned?: { id: string; kind: "session" | "library"; title: string } }) {
  const [listings, setListings] = useState<Record<string, Listing>>({});
  const [picked, setPicked] = useState("");
  const [repo, setRepo] = useState("");
  const [draft, setDraft] = useState("");
  const [replies, setReplies] = useState<Reply[]>([]);
  const running = useRef<AbortController | null>(null);
  const following = useRef(true);
  const busy = replies.at(-1)?.done === false;

  // One list of the models every working key can use.
  useEffect(() => {
    let stale = false;
    setPicked(recall());
    for (const vendor of vendors) {
      fetch(`/api/ask/models?provider=${encodeURIComponent(vendor.id)}`)
        .then((r) => r.json() as Promise<Partial<Listing>>)
        .then((data): Listing => ({
          models: data.models ?? [],
          preferred: data.preferred,
          error: data.error ?? (data.models?.length ? undefined : `${vendor.label} offers no chat models to this key.`),
        }))
        .catch((): Listing => ({ models: [], error: `Could not load ${vendor.label}'s models.` }))
        .then((listing) => !stale && setListings((all) => ({ ...all, [vendor.id]: listing })));
    }
    return () => { stale = true; };
  }, [vendors]);

  // A value is "vendor|model".
  const groups = vendors.filter((v) => listings[v.id]?.models.length);
  const values = groups.flatMap((v) => listings[v.id]!.models.map((m) => `${v.id}|${m.id}`));
  const loading = vendors.some((v) => !listings[v.id]);
  const first = groups[0] && `${groups[0].id}|${listings[groups[0].id]!.preferred}`;
  const selected = values.includes(picked) ? picked : loading ? "" : (first ?? "");
  const [vendor = "", model = ""] = selected.split(/\|(.*)/);
  const failures = vendors.flatMap((v) => listings[v.id]?.error ?? []);

  // Keep the newest text in view, unless the reader has scrolled up to read.
  useEffect(() => {
    const onScroll = () => { following.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 80; };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (following.current && replies.length) window.scrollTo({ top: document.body.scrollHeight });
  }, [replies]);

  const patch = (change: (reply: Reply) => Partial<Reply>) =>
    setReplies((all) => all.map((r, i) => (i === all.length - 1 ? { ...r, ...change(r) } : r)));

  async function ask(question: string) {
    if (!question.trim() || !model || busy) return;
    const history = replies.flatMap((r) =>
      r.text ? [{ role: "user", content: r.question }, { role: "assistant", content: r.text }] : [],
    );
    setDraft("");
    following.current = true;
    setReplies((all) => [...all, { question, text: "", sources: [], model, done: false }]);
    const abort = new AbortController();
    running.current = abort;
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: vendor, model, question, repo, history,
          [pinned?.kind === "library" ? "page" : "session"]: pinned?.id,
        }),
        signal: abort.signal,
      });
      const type = response.headers.get("content-type") ?? "";
      if (!type.startsWith("application/x-ndjson")) {
        const data = type.startsWith("application/json") ? ((await response.json()) as { error?: string }) : undefined;
        patch(() => ({ error: data?.error ?? "Your sign-in has ended. Reload the page." }));
        return;
      }
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line) as { type: string; text?: string; note?: string; error?: string; sources?: Source[] };
          if (event.type === "sources") patch(() => ({ sources: event.sources! }));
          if (event.type === "text") patch((r) => ({ text: r.text + event.text }));
          if (event.note) patch(() => ({ note: event.note }));
          if (event.type === "error") patch(() => ({ error: event.error }));
        }
      }
    } catch {
      patch(() => (abort.signal.aborted ? { note: "Stopped." } : { error: "The connection was lost." }));
    } finally {
      patch(() => ({ done: true }));
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };
  const enter = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  };
  const pick = "min-w-0 cursor-pointer rounded-control bg-subtle px-2 py-1.5 text-sm font-semibold";

  return (
    // Room at the bottom so the floating box never covers the end of an answer.
    <div className="pb-52">
      {replies.length === 0 ? (
        <div className="space-y-4 py-[12vh] text-center">
          <h1 className="text-3xl font-bold">Ask the docs</h1>
          <p className="text-muted">Answers come from session docs in your repos, with a link to each source.</p>
          <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTED.map((question) => (
              <button key={question} type="button" disabled={!model} onClick={() => void ask(question)} className="cursor-pointer rounded-full border border-border bg-surface px-3 py-1.5 text-sm hover:bg-subtle disabled:opacity-50">
                {question}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-xl font-bold">Ask the docs</h1>
            <button type="button" className="cursor-pointer text-sm font-semibold text-link disabled:opacity-50" disabled={busy} onClick={() => setReplies([])}>
              New chat
            </button>
          </div>
          {replies.map((reply, i) => (
            <div key={i} className="space-y-3">
              <p className="ml-auto w-fit max-w-[85%] rounded-card bg-subtle px-4 py-3 break-words whitespace-pre-wrap">{reply.question}</p>
              <div className="space-y-3" aria-live="polite">
                <p className="text-sm text-muted">
                  {reply.model}
                  {reply.sources.length > 0 && ` · from ${reply.sources.length} doc${reply.sources.length > 1 ? "s" : ""}`}
                  {!reply.done && !reply.text && " · thinking…"}
                </p>
                {reply.text && <Answer text={reply.text} sources={reply.sources} />}
                {reply.error && <p className="text-danger">{reply.error}</p>}
                {reply.note && <p className="text-sm text-warning">{reply.note}</p>}
                {reply.done && reply.text && !/\[\d+\]/.test(reply.text) && (
                  <p className="text-sm text-warning">This answer cites no doc, so check it before relying on it.</p>
                )}
                {reply.done && <Sources reply={reply} />}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-linear-to-t from-bg from-60% to-transparent px-5 pt-6 pb-3">
        <div className="pointer-events-auto mx-auto max-w-3xl space-y-2">
          {failures.map((failure) => (
            <p key={failure} className="rounded-control border border-border bg-surface px-3 py-2 text-sm text-danger">
              {failure} <Link href="/settings?tab=ai" className="underline">Check the key</Link>
            </p>
          ))}
          <form onSubmit={submit} className="rounded-2xl border border-border bg-surface p-3 shadow-lg focus-within:border-link">
            {pinned && (
              <p className="mb-2 flex w-fit max-w-full items-center gap-2 rounded-control bg-subtle px-2 py-1 text-sm">
                <span className="truncate">About: <strong>{pinned.title}</strong></span>
                <Link href="/ask" aria-label="Stop asking about this one only" className="px-1 font-bold text-muted">×</Link>
              </p>
            )}
            <textarea
              rows={1} value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)} onKeyDown={enter}
              aria-label="Ask a question" placeholder="Ask about what was built, why, or what is still open"
              className="block field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent px-1 py-1 outline-none"
            />
            <div className="mt-2 flex items-center gap-2">
              <select aria-label="Model" className={`${pick} max-w-[45%]`} value={selected} disabled={!values.length} onChange={(e) => { setPicked(e.target.value); remember(e.target.value); }}>
                {!selected && <option value="">{loading ? "Loading models…" : "No model available"}</option>}
                {groups.map((v) => (
                  <optgroup key={v.id} label={v.label}>
                    {listings[v.id]!.models.map((m) => <option key={m.id} value={`${v.id}|${m.id}`}>{m.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <select aria-label="Repo" className={`${pick} max-w-[30%]`} value={repo} onChange={(e) => setRepo(e.target.value)}>
                <option value="">All repos</option>
                {repos.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              {busy ? (
                <button type="button" className="button ml-auto" onClick={() => running.current?.abort()}>Stop</button>
              ) : (
                <button className="button ml-auto disabled:opacity-50" disabled={!model || !draft.trim()}>Ask</button>
              )}
            </div>
          </form>
          <p className="text-center text-xs text-muted">
            Your question and matching docs go to the model&apos;s vendor. <Link href="/settings?tab=ai" className="underline">Keys</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** The cited docs, numbered as in the answer. */
function Sources({ reply }: { reply: Reply }) {
  const cited = reply.sources
    .map((source, i) => ({ ...source, n: i + 1 }))
    .filter((source) => reply.text.includes(`[${source.n}]`));
  if (!cited.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {cited.map((source) => (
        <li key={source.n} className="min-w-0 flex-1 basis-56">
          <Link href={source.href} className="block h-full rounded-control border border-border bg-surface px-3 py-2 hover:bg-subtle">
            <span className="block text-[13px] break-words text-muted">[{source.n}] {source.repo} · {source.date ? shortDay(source.date) : source.path}</span>
            <span className="font-semibold">{source.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
