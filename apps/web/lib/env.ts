export const env = {
  /** Read folders from disk, with no sign-in. Ignored once a GitHub App exists. */
  get localMode() {
    return process.env.LIOR_LOCAL_MODE === "1";
  },
  /** The address people open Lior at. */
  get url() {
    return (process.env.LIOR_URL || "http://localhost:3000").replace(/\/+$/, "");
  },
  get secret() {
    const secret = process.env.LIOR_SECRET ?? "";
    if (secret.length < 32) throw new Error("LIOR_SECRET must be set to at least 32 characters (try: openssl rand -hex 32)");
    return secret;
  },
  get syncMinutes() {
    const minutes = Number(process.env.LIOR_SYNC_MINUTES ?? 60);
    return Number.isFinite(minutes) && minutes >= 0 ? minutes : 60;
  },
};
