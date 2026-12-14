import { index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/** A copy of the docs in git. Everything here can be deleted and synced again. */
export const sessions = pgTable(
  "sessions",
  {
    repo: text().notNull(),
    file: text().notNull(),
    title: text().notNull(),
    date: timestamp({ mode: "string" }).notNull(),
    summary: text().notNull(),
    goal: text(),
    feature: text(),
    author: text(),
    type: text(),
    status: text(),
    tags: text().array().notNull(),
    files: text().array().notNull(),
    openQuestions: integer("open_questions").notNull(),
    branch: text(),
    commit: text(),
    pr: text(),
    sessionId: text("session_id"),
    body: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.repo, t.file] }), index("sessions_date").on(t.date)],
);

export type SessionRow = typeof sessions.$inferSelect;
