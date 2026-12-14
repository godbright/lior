import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SetupForm } from "@/components/setup-form";
import { loadApp } from "@/lib/app-config";
import { env } from "@/lib/env";
import { buildManifest, isPublicUrl } from "@/lib/manifest";
import { isSetupCookie, manifestState, SETUP_COOKIE } from "@/lib/setup-code";
import { unlockSetup } from "../actions";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  code: "That setup code is not right.",
  state: "GitHub's reply could not be checked. Start again from this page.",
  github: "GitHub did not finish creating the app. Start again, and check the server log if it repeats.",
};

export default async function Setup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await loadApp()) redirect("/");
  const { error } = await searchParams;
  const unlocked = isSetupCookie((await cookies()).get(SETUP_COOKIE)?.value);
  const manifest = buildManifest(env.url, `Lior-${randomBytes(3).toString("hex")}`);

  return (
    <main className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Connect GitHub</h1>
        <p className="text-muted">A one-time step for this install.</p>
      </div>
      {error && ERRORS[error] && <p className="card text-danger">{ERRORS[error]}</p>}

      <section className="card space-y-2">
        <h2 className="text-lg font-semibold">What you need</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>A GitHub account. For an organisation&apos;s repos, you must be an owner of the organisation.</li>
          <li>This install&apos;s address: <code className="font-mono text-sm">{env.url}</code> (set with <code className="font-mono text-sm">LIOR_URL</code>).</li>
          <li>The setup code printed in the server log when Lior started.</li>
        </ul>
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-semibold">What happens</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>GitHub asks you to confirm a new app that belongs to you. It can only read code and repo details.</li>
          <li>You choose which repos it is installed on.</li>
          <li>You sign in to Lior with GitHub.</li>
        </ol>
        <p className="text-sm text-muted">
          {isPublicUrl(env.url)
            ? "GitHub will notify Lior of every push."
            : "This address is not public, so GitHub cannot notify Lior of pushes. Lior re-syncs on a schedule and when you press Sync now."}
        </p>
      </section>

      <section className="card">
        {unlocked ? (
          <SetupForm manifest={JSON.stringify(manifest)} state={manifestState()} />
        ) : (
          <form action={unlockSetup} className="space-y-3">
            <label className="block font-semibold text-heading">
              Setup code
              <input name="code" required autoComplete="off" className="input mt-1 block w-full font-mono" />
            </label>
            <button className="button">Continue</button>
          </form>
        )}
      </section>
    </main>
  );
}
