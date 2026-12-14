import { decrypt, encrypt } from "./crypto.ts";
import { db } from "./db.ts";
import { appConfig } from "./db-schema.ts";
import { env } from "./env.ts";
import type { AppCredentials } from "./github.ts";

// Kept in memory once read, so an idle install does not query the database.
const globals = globalThis as unknown as { liorApp?: AppCredentials };

export async function loadApp(): Promise<AppCredentials | undefined> {
  if (!globals.liorApp) {
    const [row] = await db().select().from(appConfig);
    if (row) globals.liorApp = JSON.parse(decrypt(row.sealed, env.secret)) as AppCredentials;
  }
  return globals.liorApp;
}

/** Stores the first app only: an existing connection is never overwritten. */
export async function saveApp(app: AppCredentials): Promise<boolean> {
  const rows = await db()
    .insert(appConfig)
    .values({ id: 1, sealed: encrypt(JSON.stringify(app), env.secret) })
    .onConflictDoNothing()
    .returning({ id: appConfig.id });
  return rows.length > 0;
}

export async function isLocalMode() {
  return env.localMode && !(await loadApp().catch(() => undefined));
}
