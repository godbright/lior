export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { migrateDatabase, syncAll } = await import("./lib/sync.ts");
    try {
      await migrateDatabase();
      await syncAll();
    } catch (error) {
      console.error("startup sync failed:", (error as Error).message);
    }
  }
}
