import { createSign } from "node:crypto";

const API = "https://api.github.com";

export interface AppCredentials {
  appId: number;
  slug: string;
  name: string;
  owner: string;
  htmlUrl: string;
  clientId: string;
  clientSecret: string;
  privateKey: string;
  webhookSecret: string;
}

export class GitHubError extends Error {
  constructor(readonly status: number, path: string) {
    super(`GitHub returned ${status} for ${path.split("?")[0]}`);
  }
}

async function request(path: string, token: string | undefined, init: RequestInit = {}) {
  const response = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "lior",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) throw new GitHubError(response.status, path);
  return response;
}

export async function get<T>(path: string, token: string): Promise<T> {
  return (await request(path, token)).json() as Promise<T>;
}

/** Follows pagination. `pick` pulls the list out of each page. */
async function all<P, T>(path: string, token: string, pick: (page: P) => T[]): Promise<T[]> {
  const items: T[] = [];
  let next: string | undefined = `${path}?per_page=100`;
  while (next) {
    const response: Response = await request(next, token);
    items.push(...pick((await response.json()) as P));
    next = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("link") ?? "")?.[1];
    // The token must never be sent anywhere else.
    if (next && !next.startsWith(`${API}/`)) throw new Error("unexpected pagination link from GitHub");
  }
  return items;
}

export function appJwt({ appId, privateKey }: Pick<AppCredentials, "appId" | "privateKey">, now = Date.now()) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const seconds = Math.floor(now / 1000);
  const body = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iat: seconds - 60, exp: seconds + 540, iss: String(appId) })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(privateKey, "base64url")}`;
}

export interface Installation { id: number; suspended_at: string | null }
export interface Repository { id: number; full_name: string; default_branch: string; pushed_at?: string | null }

export const listInstallations = (app: AppCredentials) =>
  all<Installation[], Installation>("/app/installations", appJwt(app), (page) => page);

export async function installationToken(app: AppCredentials, installationId: number) {
  const response = await request(`/app/installations/${installationId}/access_tokens`, appJwt(app), { method: "POST" });
  return ((await response.json()) as { token: string }).token;
}

export const installationRepos = (token: string) =>
  all<{ repositories: Repository[] }, Repository>("/installation/repositories", token, (p) => p.repositories);

/** Ids of installed repos that this user can read. GitHub does the intersection. */
export async function userRepoIds(userToken: string): Promise<number[]> {
  const installations = await all<{ installations: Installation[] }, Installation>(
    "/user/installations", userToken, (p) => p.installations,
  );
  const lists = await Promise.all(
    installations.map((i) =>
      all<{ repositories: Repository[] }, Repository>(`/user/installations/${i.id}/repositories`, userToken, (p) => p.repositories),
    ),
  );
  return lists.flat().map((r) => r.id);
}

export async function convertManifest(code: string): Promise<AppCredentials> {
  const response = await request(`/app-manifests/${encodeURIComponent(code)}/conversions`, undefined, { method: "POST" });
  const app = (await response.json()) as {
    id: number; slug: string; name: string; html_url: string; owner: { login: string };
    client_id: string; client_secret: string; pem: string; webhook_secret: string | null;
  };
  return {
    appId: app.id, slug: app.slug, name: app.name, owner: app.owner.login, htmlUrl: app.html_url,
    clientId: app.client_id, clientSecret: app.client_secret, privateKey: app.pem,
    webhookSecret: app.webhook_secret ?? "",
  };
}
