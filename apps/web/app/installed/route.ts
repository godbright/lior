import { NextResponse } from "next/server";
import { loadApp } from "@/lib/app-config";
import { env } from "@/lib/env";
import { requestSync } from "@/lib/request-sync";

/** GitHub sends the browser here after the App is installed or its repos change. */
export async function GET() {
  if (await loadApp()) {
    await requestSync().catch((error) => console.error("sync failed:", (error as Error).message));
  }
  return NextResponse.redirect(`${env.url}/settings`);
}
