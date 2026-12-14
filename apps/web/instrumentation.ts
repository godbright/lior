export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { migrateDatabase, syncAll } = await import("./lib/sync.ts");
  const { loadApp, isLocalMode } = await import("./lib/app-config.ts");
  const { env } = await import("./lib/env.ts");
  // Not awaited: the server answers requests while this runs.
  const background = () => {
    const started = Date.now();
    void syncAll().then(
      () => console.log(`sync finished in ${Math.round((Date.now() - started) / 1000)}s`),
      (error) => console.error("sync failed:", error.message),
    );
  };
  try {
    await migrateDatabase();
    if (await isLocalMode()) {
      console.log("Local folder mode: no sign-in. Keep this install on your own computer.");
      background();
      return;
    }
    const app = await loadApp();
    if (env.localMode) console.warn("LIOR_LOCAL_MODE is ignored: a GitHub App is connected.");
    if (!app) {
      const { setupCode } = await import("./lib/setup-code.ts");
      console.log(`\nConnect GitHub at ${env.url}/setup\nSetup code: ${setupCode()}\n`);
    } else {
      background();
    }
    // The schedule runs even before setup, so no restart is needed afterwards.
    if (env.syncMinutes) {
      setInterval(background, env.syncMinutes * 60_000).unref();
    }
  } catch (error) {
    console.error("startup failed:", (error as Error).message);
  }
}
