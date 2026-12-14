import Link from "next/link";
import { notFound } from "next/navigation";
import { AskChat } from "@/components/ask-chat";
import { requireViewer } from "@/lib/access";
import { ownerOf, vendorStatus } from "@/lib/ai/keys";
import { askEnabled } from "@/lib/ai/providers";
import { repoStatus, session } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Ask({ searchParams }: { searchParams: Promise<{ session?: string }> }) {
  if (!askEnabled()) notFound();
  const viewer = await requireViewer();
  const [, repoId, file] = /^(-?\d+)\/(.+)$/.exec((await searchParams).session ?? "") ?? [];
  const [vendors, repos, found] = await Promise.all([
    vendorStatus(ownerOf(viewer)),
    repoStatus(viewer.repoIds),
    file ? session(viewer.repoIds, Number(repoId), file) : undefined,
  ]);
  const usable = vendors.filter((v) => v.hint || v.shared).map(({ id, label }) => ({ id, label }));

  return (
    <main className="mx-auto max-w-3xl space-y-5">
      {viewer.problem && <p className="card text-warning">{viewer.problem}</p>}
      {usable.length === 0 ? (
        <div className="space-y-4 py-[12vh] text-center">
          <h1 className="text-3xl font-bold">Ask the docs</h1>
          <p className="text-muted">To ask questions, add an API key for Anthropic, OpenAI, Google Gemini or OpenRouter.</p>
          <Link href="/settings?tab=ai" className="button inline-block">Add a key</Link>
        </div>
      ) : (
        <AskChat
          vendors={usable}
          repos={repos.filter((r) => r.docs > 0).map((r) => r.name)}
          pinned={found ? { id: `${found.row.repoId}/${found.row.file}`, title: found.row.title } : undefined}
        />
      )}
    </main>
  );
}
