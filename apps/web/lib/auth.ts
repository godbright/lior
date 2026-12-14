import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { loadApp } from "./app-config.ts";
import { sign } from "./crypto.ts";
import { db } from "./db.ts";
import { account, session, user, verification } from "./db-schema.ts";
import { env } from "./env.ts";
import type { AppCredentials } from "./github.ts";

function create(app: AppCredentials) {
  return betterAuth({
    baseURL: env.url,
    secret: sign("auth", env.secret),
    database: drizzleAdapter(db(), { provider: "pg", schema: { user, session, account, verification } }),
    socialProviders: {
      github: {
        clientId: app.clientId,
        clientSecret: app.clientSecret,
        // The app has no permission to read email addresses, and Lior does not need them.
        mapProfileToUser: (profile) => ({
          email: `${profile.id}@users.noreply.github.com`,
          name: profile.login,
        }),
      },
    },
    account: { encryptOAuthTokens: true },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

const globals = globalThis as unknown as { liorAuth?: ReturnType<typeof create> };

/** Sign-in needs the GitHub App, so it only exists after setup. */
export async function getAuth() {
  if (!globals.liorAuth) {
    const app = await loadApp();
    if (app) globals.liorAuth = create(app);
  }
  return globals.liorAuth;
}
