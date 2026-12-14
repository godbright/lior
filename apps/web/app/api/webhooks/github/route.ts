import { after } from "next/server";
import { loadApp } from "@/lib/app-config";
import { validSignature } from "@/lib/crypto";
import { repoIdCache } from "@/lib/repo-access";
import { forgetRepos, syncAll, syncPushed } from "@/lib/sync";
import { webhookAction } from "@/lib/webhook";

const MAX_BYTES = 25 * 1024 * 1024; // GitHub's own limit

export async function POST(request: Request) {
  const app = await loadApp();
  if (!app?.webhookSecret) return new Response("webhooks are not set up", { status: 404 });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return new Response("too large", { status: 413 });
  const body = await request.text();
  if (!validSignature(body, request.headers.get("x-hub-signature-256"), app.webhookSecret)) {
    return new Response("bad signature", { status: 401 });
  }

  const action = webhookAction(request.headers.get("x-github-event"), JSON.parse(body));
  // Answer at once: GitHub gives up after 10 seconds.
  after(async () => {
    try {
      if (action.do === "sync-repo") await syncPushed(app, action.repo);
      if (action.do === "sync-all") {
        repoIdCache.clear();
        await forgetRepos(action.removed);
        await syncAll();
      }
    } catch (error) {
      console.error("webhook sync failed:", (error as Error).message);
    }
  });
  return new Response(null, { status: 202 });
}
