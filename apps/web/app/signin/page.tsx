import { redirect } from "next/navigation";
import { GitHubButton } from "@/components/github-button";
import { isLocalMode, loadApp } from "@/lib/app-config";
import { signIn } from "../actions";

export const dynamic = "force-dynamic";

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await isLocalMode()) redirect("/");
  if (!(await loadApp())) redirect("/setup");
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-xs flex-col justify-center text-center">
      <h1 className="text-xl font-bold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">You will see only the repos you can read on GitHub.</p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          Sign-in did not complete. Please try again.
        </p>
      )}
      <form action={signIn} className="mt-6">
        <GitHubButton />
      </form>
    </main>
  );
}
