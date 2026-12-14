import { CheckButton } from "@/components/check-button";
import { SessionCard } from "@/components/session-card";
import { requireViewer } from "@/lib/access";
import { reviewQueue } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export default async function Review() {
  const { repoIds, problem } = await requireViewer();
  const { waiting, checked } = await reviewQueue(repoIds);

  return (
    <main className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-3xl font-bold">To verify</h1>
        <p className="text-muted">
          Sessions where no test run is known to have passed on the final code. Check the change yourself, then mark it.
        </p>
      </div>
      {problem && <p className="card text-warning">{problem}</p>}
      {waiting.length === 0 && <p className="card text-muted">Nothing is waiting to be verified.</p>}
      {waiting.map((row) => (
        <div key={`${row.repoId}/${row.file}`} className="space-y-2">
          <SessionCard row={row} showDay />
          <CheckButton repoId={row.repoId} file={row.file} checked={false} />
        </div>
      ))}
      {checked.length > 0 && (
        <section className="space-y-3 pt-6">
          <h2 className="label">Recently checked</h2>
          {checked.map((row) => (
            <div key={`${row.repoId}/${row.file}`} className="space-y-1">
              <SessionCard row={row} showDay />
              <div className="flex gap-3 text-sm text-muted">
                <span>Checked by {row.reviewer}</span>
                <CheckButton repoId={row.repoId} file={row.file} checked />
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
