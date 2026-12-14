import Link from "next/link";
import { removeAiKey, saveAiKey } from "@/app/actions";
import type { vendorStatus } from "@/lib/ai/keys";

type Vendor = Awaited<ReturnType<typeof vendorStatus>>[number];

const quiet = "cursor-pointer rounded-control border border-border px-3 py-1.5 text-sm font-semibold hover:bg-subtle";

export function AiSettings({ vendors, canSave, result, vendor }: { vendors: Vendor[]; canSave: boolean; result?: string; vendor?: string }) {
  const name = vendors.find((v) => v.id === vendor)?.label;
  const ready = vendors.some((v) => v.hint || v.shared);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Ask the docs</h2>
          <p className="text-sm text-muted">Add a key for any vendor you want to use. Your keys are yours alone.</p>
        </div>
        {ready && <Link href="/ask" className="button">Ask a question</Link>}
      </div>
      {name && result === "saved" && <p role="status" className="card py-3 text-success">{name} key saved.</p>}
      {name && result === "refused" && <p role="alert" className="card py-3 text-danger">{name} did not accept that key, so it was not saved.</p>}
      {!canSave && (
        <p className="card py-3 text-sm text-warning">
          To add keys here, set <code className="font-mono">LIOR_SECRET</code> and restart. Keys set as server variables work without it.
        </p>
      )}
      <ul className="card divide-y divide-border p-0">
        {vendors.map((v) => (
          <li key={v.id} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 flex-1 basis-40 font-semibold">{v.label}</span>
              {v.hint ? (
                <span className="badge text-success">Your key ····{v.hint}</span>
              ) : v.shared ? (
                <span className="badge text-success">{v.id === "custom" ? "Set up on the server" : "Server's key"}</span>
              ) : (
                <span className="badge text-muted">No key</span>
              )}
            </div>
            {v.id !== "custom" && canSave && (
              // Closed again after saving, so the list stays short.
              <details key={`${v.id}-${v.hint ?? ""}`} className="group mt-2">
                <summary className={`${quiet} inline-block list-none group-open:bg-subtle`}>{v.hint ? "Replace or remove" : "Add your key"}</summary>
                <div className="mt-3 space-y-2">
                  <form action={saveAiKey} className="flex flex-wrap gap-2">
                    <input type="hidden" name="provider" value={v.id} />
                    <input
                      name="key" type="password" autoComplete="off" required maxLength={500} aria-label={`${v.label} API key`}
                      placeholder="Paste an API key" className="input min-w-0 flex-1 basis-60"
                    />
                    <button className="button">Save</button>
                  </form>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    {v.keyUrl && <a href={v.keyUrl} target="_blank" rel="noreferrer" className="text-link underline">Get a key from {v.label}</a>}
                    {v.hint && (
                      <form action={removeAiKey}>
                        <input type="hidden" name="provider" value={v.id} />
                        <button className="cursor-pointer text-danger underline">Remove key</button>
                      </form>
                    )}
                  </div>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        When you ask, your question and up to 8 matching session docs are sent to the vendor you pick, and that account pays for it.
        Keys are stored encrypted and never shown again.
      </p>
    </>
  );
}
