import { repoIdCache } from "./repo-access.ts";
import { syncAll } from "./sync.ts";

const globals = globalThis as unknown as { liorLastRequest?: number };

/** A sync asked for by a person, at most once every 15 seconds. */
export async function requestSync() {
  repoIdCache.clear();
  if (Date.now() - (globals.liorLastRequest ?? 0) < 15_000) return;
  globals.liorLastRequest = Date.now();
  await syncAll();
}
