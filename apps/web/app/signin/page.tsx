import { redirect } from "next/navigation";
import { isLocalMode, loadApp } from "@/lib/app-config";
import { signIn } from "../actions";

export const dynamic = "force-dynamic";

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await isLocalMode()) redirect("/");
  if (!(await loadApp())) redirect("/setup");
  const { error } = await searchParams;
  return (
    <main className="card mx-auto mt-10 max-w-md text-center">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="my-3 text-muted">You will see only repos you can already read on GitHub.</p>
      {error && <p className="mb-3 text-danger">Sign-in did not complete. Please try again.</p>}
      <form action={signIn}>
        <button className="button">Continue with GitHub</button>
      </form>
    </main>
  );
}
