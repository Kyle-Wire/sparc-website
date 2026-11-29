/**
 * Share-link tokens. A link is /s/<token>, where the token is the share's own
 * id plus an HMAC of that id under SHARE_LINK_SECRET:
 *
 *   <22 chars: the share id, base64url>.<24 chars: HMAC-SHA256(secret, "share:v1:" + id), first 18 bytes, base64url>
 *
 * Why this shape: the database holds no secret at all (a leaked table opens no
 * report), yet the buyer can copy the same link again at any time, because the
 * server can rebuild it from the id. Turning one link off is a row update
 * (revoked_at). Rotating SHARE_LINK_SECRET turns every link off at once.
 *
 * Pure apart from node:crypto, so it is tested (share.test.ts).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{24}$/;
const MIN_SECRET = 32;

/** The server's secret, or null when sharing is not set up (links are then refused, never weakly signed). */
export function shareSecret(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.SHARE_LINK_SECRET;
  return s && s.length >= MIN_SECRET ? s : null;
}

const idToB64 = (id: string) => Buffer.from(id.replace(/-/g, ""), "hex").toString("base64url");
function b64ToId(s: string): string | null {
  const hex = Buffer.from(s, "base64url").toString("hex");
  if (hex.length !== 32) return null;
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return UUID.test(id) ? id : null;
}
const mac = (secret: string, id: string) =>
  createHmac("sha256", secret).update(`share:v1:${id.toLowerCase()}`).digest().subarray(0, 18);

export function signShare(id: string, secret: string): string {
  if (!UUID.test(id)) throw new Error("share id must be a uuid");
  return `${idToB64(id.toLowerCase())}.${mac(secret, id).toString("base64url")}`;
}

/** The share id a token names, or null if it is malformed or was not signed with this secret. */
export function openShareToken(token: string, secret: string): string | null {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  const [idPart, sigPart] = token.split(".");
  const id = b64ToId(idPart);
  if (!id) return null;
  const given = Buffer.from(sigPart, "base64url");
  const want = mac(secret, id);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  return id;
}

export const sharePath = (token: string) => `/s/${token}`;
