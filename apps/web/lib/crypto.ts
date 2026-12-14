import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const key = (secret: string) => createHash("sha256").update(`lior:encrypt:${secret}`).digest();

export function encrypt(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function decrypt(sealed: string, secret: string): string {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

export const sign = (purpose: string, secret: string) =>
  createHmac("sha256", secret).update(`lior:${purpose}`).digest("hex");

export function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Checks GitHub's X-Hub-Signature-256 header against the raw request body. */
export function validSignature(body: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  return sameText(header, `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
}
