import { requireViewer } from "@/lib/access";
import { keyFor, ownerOf } from "@/lib/ai/keys";
import { messages, SYSTEM } from "@/lib/ai/prompt";
import { askEnabled, explain, streamAnswer, type Turn } from "@/lib/ai/providers";
import { allow } from "@/lib/ai/rate-limit";
import { retrieve } from "@/lib/ai/retrieve";
import { sameOrigin } from "@/lib/ai/same-origin";
import { pageHref, sessionHref } from "@/lib/format";

export const dynamic = "force-dynamic";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Streams an answer as one JSON object per line: sources, then text, then done or error. */
export async function POST(request: Request) {
  if (!askEnabled()) return fail(404, "Ask the docs is turned off.");
  if (!sameOrigin(request)) return fail(403, "Asked from another site.");
  const viewer = await requireViewer();
  const owner = ownerOf(viewer);

  const input = (await request.json().catch(() => null)) as null | {
    provider?: unknown; model?: unknown; question?: unknown; repo?: unknown; session?: unknown; page?: unknown; history?: unknown;
  };
  const question = typeof input?.question === "string" ? input.question.trim().slice(0, 2000) : "";
  const model = typeof input?.model === "string" ? input.model.slice(0, 200) : "";
  if (!question || !model) return fail(400, "A question and a model are needed.");
  const vendor = await keyFor(owner, String(input?.provider));
  if (!vendor) return fail(400, "There is no API key for that vendor. Add one in Settings.");
  if (!allow(owner)) return fail(429, "That is a lot of questions. Wait a minute.");

  const history = (Array.isArray(input?.history) ? input.history : []).filter(
    (t): t is Turn => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string" && !!t.content,
  );
  // "Ask about this change" or "about this file": "<repo id>/<file>".
  const about = typeof input?.page === "string" ? input.page : typeof input?.session === "string" ? input.session : "";
  const [, repoId, file] = /^(-?\d+)\/(.+)$/.exec(about) ?? [];
  // A follow-up such as "why?" is about what was asked before it.
  const before = history.findLast((t) => t.role === "user")?.content ?? "";
  const docs = await retrieve(viewer.repoIds, `${question} ${before}`, {
    repo: typeof input?.repo === "string" && input.repo ? input.repo : undefined,
    pinned: file ? { kind: typeof input?.page === "string" ? "library" : "session", repoId: Number(repoId), file } : undefined,
  });

  const encoder = new TextEncoder();
  const stopped = new AbortController();
  const signal = AbortSignal.any([request.signal, stopped.signal]);
  const body = new ReadableStream({
    async start(controller) {
      const send = (line: object) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      try {
        send({
          type: "sources",
          sources: docs.map((d) => ({
            title: d.title,
            repo: d.repo,
            // Sessions have a date; files are told apart by their path.
            date: d.date,
            path: d.kind === "library" ? d.file : undefined,
            href: d.kind === "library" ? pageHref({ repoId: d.repoId, path: d.file }) : sessionHref(d),
          })),
        });
        // Nothing to answer from: no model call, so no cost and no invented answer.
        if (!docs.length) {
          send({ type: "done", note: "There are no docs to answer from yet." });
          return;
        }
        const turns = messages(history, question, docs, new Date().toISOString().slice(0, 10));
        for await (const piece of streamAnswer(vendor.provider, vendor.key, model, SYSTEM, turns, signal)) {
          send("text" in piece ? { type: "text", text: piece.text } : { type: "note", note: piece.note });
        }
        send({ type: "done" });
      } catch (error) {
        if (signal.aborted) return;
        console.error(`ask: ${vendor.provider.id} failed`, (error as { status?: number }).status ?? (error as Error).name);
        send({ type: "error", error: explain(vendor.provider, error) });
      } finally {
        if (!signal.aborted) controller.close();
      }
    },
    cancel() {
      stopped.abort();
    },
  });
  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
