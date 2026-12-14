"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/access";
import { loadApp } from "@/lib/app-config";
import { getAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { requestSync } from "@/lib/request-sync";
import { setChecked } from "@/lib/reviews";
import { isSetupCode, SETUP_COOKIE, setupCookie } from "@/lib/setup-code";

// Server actions are public endpoints: each one checks who is calling.

export async function syncNow() {
  await requireViewer();
  await requestSync();
  revalidatePath("/", "layout");
}

export async function markChecked(form: FormData) {
  const { repoIds, user } = await requireViewer();
  await setChecked(repoIds, Number(form.get("repo")), String(form.get("file")), user?.name ?? "local user", form.get("checked") === "1");
  revalidatePath("/", "layout");
}

export async function unlockSetup(form: FormData) {
  if (await loadApp()) redirect("/");
  if (!isSetupCode(String(form.get("code") ?? ""))) redirect("/setup?error=code");
  (await cookies()).set(SETUP_COOKIE, setupCookie(), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.url.startsWith("https:"),
    maxAge: 3600,
    path: "/",
  });
  redirect("/setup");
}

export async function signIn() {
  const auth = await getAuth();
  if (!auth) redirect("/setup");
  const result = await auth.api.signInSocial({
    body: { provider: "github", callbackURL: "/", errorCallbackURL: "/signin?error=1" },
    headers: await headers(),
  });
  redirect(result.url!);
}

export async function signOut() {
  await (await getAuth())?.api.signOut({ headers: await headers() });
  redirect("/signin");
}
