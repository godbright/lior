import { and, eq } from "drizzle-orm";
import { decrypt, encrypt } from "../crypto.ts";
import { db } from "../db.ts";
import { aiKeys } from "../db-schema.ts";
import { env } from "../env.ts";
import { provider, providers, sharedKey, type Provider, type ProviderId } from "./providers.ts";

/** Keys belong to one person. Local folder mode has no sign-in, so it has one owner. */
export const ownerOf = (viewer: { user?: { id: string } }) => viewer.user?.id ?? "local";

/** Saving keys needs LIOR_SECRET, which local folder mode may not have. */
export const canSaveKeys = () => (process.env.LIOR_SECRET ?? "").length >= 32;

const mine = (owner: string, id: ProviderId) => and(eq(aiKeys.userId, owner), eq(aiKeys.provider, id));

export async function saveKey(owner: string, id: ProviderId, key: string) {
  const row = { sealed: encrypt(key, env.secret), hint: key.slice(-4) };
  await db()
    .insert(aiKeys)
    .values({ userId: owner, provider: id, ...row })
    .onConflictDoUpdate({ target: [aiKeys.userId, aiKeys.provider], set: row });
}

export const removeKey = (owner: string, id: ProviderId) => db().delete(aiKeys).where(mine(owner, id));

/** The person's own key, else the server's. Never sent to the browser. */
export async function keyFor(owner: string, id: string): Promise<{ provider: Provider; key: string } | undefined> {
  const found = provider(id);
  if (!found) return undefined;
  const [row] = canSaveKeys() ? await db().select().from(aiKeys).where(mine(owner, found.id)) : [];
  if (row) {
    try {
      return { provider: found, key: decrypt(row.sealed, env.secret) };
    } catch {
      // LIOR_SECRET changed since it was saved: fall through, and the person adds it again.
    }
  }
  const key = sharedKey(found);
  return key ? { provider: found, key } : undefined;
}

/** For the screens: which vendors this person can use, without the keys themselves. */
export async function vendorStatus(owner: string) {
  const saved = await db().select({ provider: aiKeys.provider, hint: aiKeys.hint }).from(aiKeys).where(eq(aiKeys.userId, owner));
  return providers().map((p) => ({
    id: p.id,
    label: p.label,
    keyUrl: p.keyUrl,
    hint: saved.find((s) => s.provider === p.id)?.hint,
    shared: !!sharedKey(p),
  }));
}
