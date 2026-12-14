import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { loadApp, saveApp } from "@/lib/app-config";
import { sameText } from "@/lib/crypto";
import { env } from "@/lib/env";
import { convertManifest } from "@/lib/github";
import { isSetupCookie, manifestState, SETUP_COOKIE } from "@/lib/setup-code";

/** GitHub sends the browser here after creating the App. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code") ?? "";
  const back = (error: string) => NextResponse.redirect(`${env.url}/setup?error=${error}`);

  if (await loadApp()) return NextResponse.redirect(`${env.url}/`);
  if (!isSetupCookie((await cookies()).get(SETUP_COOKIE)?.value)) return back("code");
  if (!sameText(params.get("state") ?? "", manifestState()) || !/^[\w-]+$/.test(code)) return back("state");

  try {
    const app = await convertManifest(code);
    await saveApp(app);
    return NextResponse.redirect(`https://github.com/apps/${encodeURIComponent(app.slug)}/installations/new`);
  } catch (error) {
    console.error("setup failed:", (error as Error).message);
    return back("github");
  }
}
