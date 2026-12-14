import { sql, type SQL } from "drizzle-orm";
import { bigint, boolean, index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

// --- A copy of what is in git. It can be deleted and synced again. ---

export const repos = pgTable("repos", {
  // GitHub's id, so a rename keeps its history. Local folders use negative ids.
  id: bigint({ mode: "number" }).primaryKey(),
  name: text().notNull(),
  installationId: bigint("installation_id", { mode: "number" }),
  defaultBranch: text("default_branch"),
  lastSha: text("last_sha"),
  // GitHub's "last push" time: unchanged means there is nothing to ask about.
  pushedAt: text("pushed_at"),
  hasRule: boolean("has_rule").notNull().default(false),
  hasHook: boolean("has_hook").notNull().default(false),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    repoId: bigint("repo_id", { mode: "number" }).notNull().references(() => repos.id, { onDelete: "cascade" }),
    file: text().notNull(),
    blobSha: text("blob_sha"),
    title: text().notNull(),
    date: timestamp({ mode: "string" }).notNull(),
    summary: text().notNull(),
    goal: text(),
    feature: text(),
    author: text(),
    type: text(),
    status: text(),
    verified: text(),
    tags: text().array().notNull(),
    files: text().array().notNull(),
    openQuestions: integer("open_questions").notNull(),
    branch: text(),
    commit: text(),
    pr: text(),
    sessionId: text("session_id"),
    body: text().notNull(),
    // Everything search looks at, lower-cased. Postgres keeps it up to date.
    haystack: text().generatedAlwaysAs(
      (): SQL =>
        sql`lower(title || E'\\n' || summary || E'\\n' || coalesce(goal, '') || E'\\n' || coalesce(feature, '') || E'\\n' || coalesce(author, '') || E'\\n' || coalesce(branch, '') || E'\\n' || lior_join(tags) || E'\\n' || lior_join(files) || E'\\n' || body)`,
    ),
  },
  (t) => [
    primaryKey({ columns: [t.repoId, t.file] }),
    index("sessions_date").on(t.date),
    index("sessions_haystack").using("gin", sql`${t.haystack} gin_trgm_ops`),
  ],
);

/** A row as the sync writes it: Postgres fills in `haystack`. */
export type SessionRow = Omit<typeof sessions.$inferSelect, "haystack">;

export const pages = pgTable(
  "pages",
  {
    repoId: bigint("repo_id", { mode: "number" }).notNull().references(() => repos.id, { onDelete: "cascade" }),
    // From the repo's root, e.g. docs/setup.md.
    path: text().notNull(),
    blobSha: text("blob_sha"),
    title: text().notNull(),
    // When the file last changed, so it can sit in the timeline among the sessions.
    date: timestamp({ mode: "string" }).notNull(),
    body: text().notNull(),
    haystack: text().generatedAlwaysAs((): SQL => sql`lower(path || E'\\n' || title || E'\\n' || body)`),
  },
  (t) => [
    primaryKey({ columns: [t.repoId, t.path] }),
    index("pages_haystack").using("gin", sql`${t.haystack} gin_trgm_ops`),
  ],
);

export type PageRow = Omit<typeof pages.$inferSelect, "haystack">;

// --- Recorded in the portal, not in git: needs backups. ---

export const reviews = pgTable(
  "reviews",
  {
    repoId: bigint("repo_id", { mode: "number" }).notNull(),
    file: text().notNull(),
    // What the reviewer saw. If the doc changes, it needs checking again.
    seen: text().notNull(),
    reviewer: text().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.repoId, t.file] })],
);

// --- The GitHub App credentials, encrypted. ---

export const appConfig = pgTable("app_config", {
  id: integer().primaryKey(),
  sealed: text().notNull(),
});

// --- AI vendor keys people add for "Ask the docs", encrypted. ---

export const aiKeys = pgTable(
  "ai_keys",
  {
    // "local" in local folder mode, which has no sign-in.
    userId: text("user_id").notNull(),
    provider: text().notNull(),
    sealed: text().notNull(),
    // The last four characters, so people can tell keys apart.
    hint: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.provider] })],
);

// --- Sign-in (Better Auth). ---

const time = (name: string) => timestamp(name, { withTimezone: true });
const created = () => time("created_at").notNull().defaultNow();
const updated = () => time("updated_at").notNull().defaultNow();

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: created(),
  updatedAt: updated(),
});

const userId = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const session = pgTable("session", {
  id: text().primaryKey(),
  token: text().notNull().unique(),
  expiresAt: time("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: userId(),
  createdAt: created(),
  updatedAt: updated(),
});

export const account = pgTable("account", {
  id: text().primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: userId(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: time("access_token_expires_at"),
  refreshTokenExpiresAt: time("refresh_token_expires_at"),
  scope: text(),
  password: text(),
  createdAt: created(),
  updatedAt: updated(),
});

export const verification = pgTable("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: time("expires_at").notNull(),
  createdAt: created(),
  updatedAt: updated(),
});
