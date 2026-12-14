import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isLocalMode } from "./app-config.ts";
import { getAuth } from "./auth.ts";
import { db } from "./db.ts";
import { account, repos } from "./db-schema.ts";
import { repoIdCache } from "./repo-access.ts";

export interface Viewer {
  /** Repos this person may see. Every query takes this. */
  repoIds: number[];
  user?: { id: string; name: string };
  problem?: string;
}

/** Who is asking and what they may see. Redirects when they must set up or sign in. */
export async function requireViewer(): Promise<Viewer> {
  if (await isLocalMode()) {
    return { repoIds: (await db().select({ id: repos.id }).from(repos)).map((r) => r.id) };
  }
  const auth = await getAuth();
  if (!auth) redirect("/setup");
  const requestHeaders = await headers();
  const signedIn = await auth.api.getSession({ headers: requestHeaders });
  if (!signedIn) redirect("/signin");
  const user = { id: signedIn.user.id, name: signedIn.user.name };

  const access = await repoIdCache.get(user.id, async () => {
    const [linked] = await db()
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, user.id), eq(account.providerId, "github")));
    if (!linked) throw new Error("no linked GitHub account");
    const token = await auth.api.getAccessToken({ body: { accountId: linked.id }, headers: requestHeaders });
    if (!token.accessToken) throw new Error("no GitHub token");
    return token.accessToken;
  });
  return { user, ...access };
}
