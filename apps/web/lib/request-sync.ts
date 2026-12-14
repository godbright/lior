import { repoIdCache } from "./repo-access.ts";
import { syncAll } from "./sync.ts";

const globals = globalThis as unknown as { liorLastRequest?: number };

/**
 * A sync asked for by a person, at most once every 15 seconds. Waits a few
 * seconds for it; a longer one carries on after the page has answered.
 */
export async function requestSync() {
  repoIdCache.clear();
  if (Date.now() - (globals.liorLastRequest ?? 0) < 15_000) return;
  globals.liorLastRequest = Date.now();
  const run = syncAll().catch((error) => console.error("sync failed:", (error as Error).message));
  await Promise.race([run, new Promise((done) => setTimeout(done, 8_000))]);
}
