import { env } from "../env.ts";

/** Whether a browser request came from Lior's own pages: a question spends the key's money. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin)) return false;
  const host = new URL(origin).host;
  const ours = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return host === ours || host === new URL(env.url).host;
}
