/** Whether GitHub could reach this address to deliver webhooks. */
export function isPublicUrl(url: string): boolean {
  const { protocol, hostname } = new URL(url);
  const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)|\.(local|internal|localhost)$/i;
  return protocol === "https:" && hostname.includes(".") && !local.test(hostname);
}

/** What Lior asks GitHub to create. https://docs.github.com/apps/sharing-github-apps/registering-a-github-app-from-a-manifest */
export function buildManifest(url: string, name: string) {
  const hooks = isPublicUrl(url);
  return {
    name,
    url,
    description: "Shows what coding agents changed, from the session docs in your repos.",
    public: false,
    redirect_url: `${url}/setup/callback`,
    callback_urls: [`${url}/api/auth/callback/github`],
    setup_url: `${url}/installed`,
    setup_on_update: true,
    default_permissions: { contents: "read", metadata: "read" },
    default_events: hooks ? ["push"] : [],
    ...(hooks ? { hook_attributes: { url: `${url}/api/webhooks/github`, active: true } } : {}),
  };
}

export function manifestTarget(organisation: string, state: string) {
  const base = organisation
    ? `https://github.com/organizations/${encodeURIComponent(organisation)}/settings/apps/new`
    : "https://github.com/settings/apps/new";
  return `${base}?state=${state}`;
}
