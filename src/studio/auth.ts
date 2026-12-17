import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

export const sessionName = "studio-session";
export const lifetime = 8 * 3600;

function same(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
function secret() {
  const key = process.env.STUDIO_ACCESS_KEY;
  return key && key.length >= 32 ? key : null;
}
function sign(payload: string, key: string) {
  return createHmac("sha256", key).update("studio-v1:" + payload).digest("hex");
}
export function login(input: string) {
  const key = secret();
  if (!key || !same(input, key)) return null;
  const payload = (Date.now() + lifetime * 1000) + "." + randomBytes(16).toString("hex");
  return payload + "." + sign(payload, key);
}
export function authorized(value?: string) {
  const key = secret();
  if (!key || !value) return false;
  const [expiry, nonce, signature, extra] = value.split(".");
  return !extra && Number(expiry) > Date.now() && !!signature &&
    same(signature, sign(expiry + "." + nonce, key));
}
