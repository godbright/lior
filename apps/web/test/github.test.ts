import { generateKeyPairSync, createHmac, createVerify } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { decrypt, encrypt, validSignature } from "../lib/crypto.ts";
import { appJwt } from "../lib/github.ts";
import { buildManifest, isPublicUrl, manifestTarget } from "../lib/manifest.ts";
import { createRepoIdCache } from "../lib/repo-access.ts";
import { isSetupCode, isSetupCookie, setupCode, setupCookie } from "../lib/setup-code.ts";
import { webhookAction } from "../lib/webhook.ts";

const secret = "s".repeat(40);
process.env.LIOR_SECRET = secret;

describe("webhook signatures", () => {
  const body = '{"a":1}';
  const good = `sha256=${createHmac("sha256", "hook").update(body).digest("hex")}`;
  it("accepts only the right signature over the exact body", () => {
    expect(validSignature(body, good, "hook")).toBe(true);
    expect(validSignature(`${body} `, good, "hook")).toBe(false);
    expect(validSignature(body, good, "other")).toBe(false);
    expect(validSignature(body, null, "hook")).toBe(false);
    expect(validSignature(body, good, "")).toBe(false);
  });

  const repository = { id: 1, full_name: "o/r", default_branch: "main" };
  it("syncs only pushes to the default branch", () => {
    const push = { repository, installation: { id: 9 } };
    expect(webhookAction("push", { ...push, ref: "refs/heads/main" })).toMatchObject({ do: "sync-repo", repo: { installationId: 9 } });
    expect(webhookAction("push", { ...push, ref: "refs/heads/feature" })).toEqual({ do: "nothing" });
  });
  it("forgets removed repos", () => {
    expect(webhookAction("installation_repositories", { repositories_removed: [{ id: 3 }] })).toEqual({ do: "sync-all", removed: [3] });
    expect(webhookAction("installation", { action: "deleted", repositories: [{ id: 4 }] })).toEqual({ do: "sync-all", removed: [4] });
    expect(webhookAction("installation", { action: "created", repositories: [{ id: 4 }] })).toEqual({ do: "sync-all", removed: [] });
  });
});

describe("secrets", () => {
  it("encrypts, and refuses a wrong key or changed data", () => {
    const sealed = encrypt("private key", secret);
    expect(sealed).not.toContain("private");
    expect(decrypt(sealed, secret)).toBe("private key");
    expect(() => decrypt(sealed, "x".repeat(40))).toThrow();
    const changed = Buffer.from(sealed, "base64");
    changed[changed.length - 1]! ^= 1;
    expect(() => decrypt(changed.toString("base64"), secret)).toThrow();
  });
  it("protects setup with a code derived from the secret", () => {
    expect(isSetupCode(` ${setupCode()} `)).toBe(true);
    expect(isSetupCode("guess")).toBe(false);
    expect(isSetupCookie(setupCookie())).toBe(true);
    expect(isSetupCookie(setupCode())).toBe(false);
    expect(isSetupCookie(undefined)).toBe(false);
  });
  it("signs an app token GitHub can verify", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const [head, claims, signature] = appJwt({ appId: 7, privateKey }, 1_000_000_000).split(".");
    expect(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, signature!, "base64url")).toBe(true);
    expect(JSON.parse(Buffer.from(claims!, "base64url").toString())).toEqual({ iat: 999_940, exp: 1_000_540, iss: "7" });
  });
});

describe("manifest", () => {
  it("asks only to read", () => {
    expect(buildManifest("http://localhost:3000", "Lior").default_permissions).toEqual({ contents: "read", metadata: "read" });
  });
  it("adds webhooks only for a public address", () => {
    expect(buildManifest("http://localhost:3000", "L")).not.toHaveProperty("hook_attributes");
    expect(buildManifest("https://lior.example.com", "L")).toHaveProperty("hook_attributes.url", "https://lior.example.com/api/webhooks/github");
    for (const url of ["http://lior.example.com", "https://127.0.0.1", "https://192.168.1.4", "https://lior.local", "https://lior"]) {
      expect(isPublicUrl(url), url).toBe(false);
    }
  });
  it("targets a personal or organisation account", () => {
    expect(manifestTarget("", "s")).toBe("https://github.com/settings/apps/new?state=s");
    expect(manifestTarget("a/../b", "s")).toBe("https://github.com/organizations/a%2F..%2Fb/settings/apps/new?state=s");
  });
});

describe("access cache", () => {
  it("reuses an answer for 5 minutes, then asks again", async () => {
    let now = 0;
    const fetchIds = vi.fn(async () => [1]);
    const cache = createRepoIdCache(fetchIds, () => now);
    await cache.get("u", async () => "t");
    now = 299_000;
    await cache.get("u", async () => "t");
    expect(fetchIds).toHaveBeenCalledTimes(1);
    now = 301_000;
    await cache.get("u", async () => "t");
    expect(fetchIds).toHaveBeenCalledTimes(2);
  });
  it("shows nothing when GitHub cannot confirm, even after an earlier yes", async () => {
    let now = 0;
    let down = false;
    const cache = createRepoIdCache(async () => { if (down) throw new Error("500"); return [1]; }, () => now);
    await cache.get("u", async () => "t");
    down = true;
    now = 301_000;
    expect(await cache.get("u", async () => "t")).toMatchObject({ repoIds: [], problem: expect.any(String) });
  });
});
