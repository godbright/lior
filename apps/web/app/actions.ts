"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/access";
import { canSaveKeys, ownerOf, removeKey, saveKey } from "@/lib/ai/keys";
import { askEnabled, listModels, provider } from "@/lib/ai/providers";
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

export async function saveAiKey(form: FormData) {
  const viewer = await requireViewer();
  const vendor = provider(String(form.get("provider")));
  const key = String(form.get("key") ?? "").trim();
  if (!askEnabled() || !canSaveKeys() || !vendor || vendor.id === "custom" || !key || key.length > 500) redirect("/settings?tab=ai");
  // Ask the vendor before saving, so a mistyped key is noticed now.
  const works = await listModels(vendor, key).then(() => true, () => false);
  if (works) await saveKey(ownerOf(viewer), vendor.id, key);
  redirect(`/settings?tab=ai&key=${works ? "saved" : "refused"}&vendor=${vendor.id}`);
}

export async function removeAiKey(form: FormData) {
  const viewer = await requireViewer();
  const vendor = provider(String(form.get("provider")));
  if (vendor) await removeKey(ownerOf(viewer), vendor.id);
  redirect("/settings?tab=ai");
}
