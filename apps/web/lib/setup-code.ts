import { sameText, sign } from "./crypto.ts";
import { env } from "./env.ts";

// Derived from LIOR_SECRET, so only someone who runs the server can know them.
export const setupCode = () => sign("setup-code", env.secret).slice(0, 24);
export const setupCookie = () => sign("setup-cookie", env.secret);
export const manifestState = () => sign("manifest-state", env.secret);
export const SETUP_COOKIE = "lior_setup";
export const isSetupCode = (value: string) => sameText(value.trim(), setupCode());
export const isSetupCookie = (value: string | undefined) => !!value && sameText(value, setupCookie());
