import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { requireViewer } from "@/lib/access";
import { askEnabled } from "@/lib/ai/providers";
import { isUrl, pageHref, sessionHref } from "@/lib/format";
import { libraryFiles, libraryPage } from "@/lib/library";
import { resolveLink } from "@/lib/links";
import { SESSIONS_DIR } from "@/lib/doc-row";

export const dynamic = "force-dynamic";

const decode = (part: string) => {
  try { return decodeURIComponent(part); } catch { return part; }
};

export default async function Page({ params }: { params: Promise<{ repo: string; path: string[] }> }) {
  const { repo, path } = await params;
  const { repoIds } = await requireViewer();
  const id = Number(repo);
  const page = Number.isSafeInteger(id) ? await libraryPage(repoIds, id, path.map(decode).join("/")) : undefined;
  if (!page) notFound();
  const files = await libraryFiles(repoIds, page.repoId);
  const known = new Set(files.map((f) => f.path));
  const folder = (p: string) => p.slice(0, p.lastIndexOf("/") + 1);
  const nearby = files.filter((f) => f.path !== page.path && folder(f.path) === folder(page.path));

  // Web links stay. Links between files lead to the copy here; others are shown as words.
  const link = (href: string) => {
    if (isUrl(href) || href.startsWith("#")) return href;
    const target = resolveLink(page.path, href);
    if (!target) return undefined;
    if (known.has(target)) return pageHref({ repoId: page.repoId, path: target });
    if (target.startsWith(`${SESSIONS_DIR}/`)) return sessionHref({ repoId: page.repoId, file: target.slice(SESSIONS_DIR.length + 1) });
    return undefined;
  };

  return (
    <>
      <Link href={`/?repo=${encodeURIComponent(page.repo)}`} className="text-link">← Docs</Link>
      <div className="mt-4 grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_16rem]">
        <article className="min-w-0 space-y-4">
          <p className="text-sm break-all text-muted">{page.repo} / <code className="font-mono">{page.path}</code></p>
          {/* Most files open with their own heading; add one only if this does not. */}
          {!/^\s*#[ \t]/.test(page.body) && <h1 className="text-3xl font-bold">{page.title}</h1>}
          <div className="doc">
            <Markdown link={link}>{page.body}</Markdown>
          </div>
        </article>
        <aside className="min-w-0 space-y-4">
          {askEnabled() && (
            <Link href={`/ask?page=${encodeURIComponent(`${page.repoId}/${page.path}`)}`} className="button block text-center">Ask about this file</Link>
          )}
          {nearby.length > 0 && (
            <div className="card">
              <div className="label mb-2">In the same folder</div>
              <ul className="space-y-1">
                {nearby.map((f) => (
                  <li key={f.path}><Link href={pageHref({ repoId: page.repoId, path: f.path })} className="text-link break-words">{f.title}</Link></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
