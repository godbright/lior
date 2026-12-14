import { userRepoIds } from "./github.ts";

const TTL = 5 * 60_000;

export function createRepoIdCache(fetchIds: (token: string) => Promise<number[]>, now = Date.now) {
  const entries = new Map<string, { repoIds: number[]; expires: number }>();
  return {
    async get(userId: string, token: () => Promise<string>): Promise<{ repoIds: number[]; problem?: string }> {
      const hit = entries.get(userId);
      if (hit && hit.expires > now()) return { repoIds: hit.repoIds };
      entries.delete(userId);
      try {
        const repoIds = await fetchIds(await token());
        if (entries.size >= 10_000) entries.clear();
        entries.set(userId, { repoIds, expires: now() + TTL });
        return { repoIds };
      } catch (error) {
        console.warn("access check failed:", (error as Error).message);
        // Fail closed: if GitHub cannot confirm access, show nothing.
        return { repoIds: [], problem: "Could not confirm your repo access with GitHub. Try signing in again." };
      }
    },
    forget: (userId: string) => void entries.delete(userId),
    clear: () => entries.clear(),
  };
}

const globals = globalThis as unknown as { liorAccess?: ReturnType<typeof createRepoIdCache> };
export const repoIdCache = (globals.liorAccess ??= createRepoIdCache(userRepoIds));
