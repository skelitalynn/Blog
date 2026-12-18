import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { StudioError } from "./model";
import { privateFile } from "./files";

export const sessionName = "studio-session";
export const controlsName = "project-controls";
export const lifetime = 8 * 3600;
type Pending = { setupHash: string; expires: number };
type Password = { salt: string; digest: string; signingKey: string; failures: number; retryAt: number };
const account = privateFile<Pending | Password | null>("password", () => null);
const random = () => randomBytes(32).toString("hex");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
function same(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function derive(password: string, salt: string) {
  return new Promise<string>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 1 << 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, result) => error ? reject(error) : resolve(result.toString("hex")));
  });
}

async function credential(password: string): Promise<Password> {
  if (password.length < 6 || password.length > 128 || !password.trim())
    throw new StudioError("请使用 6 到 128 个字符的新密码。");
  const salt = random();
  return { salt, digest: await derive(password, salt), signingKey: random(), failures: 0, retryAt: 0 };
}

// Provisioning is available only from the trusted operator CLI, never over HTTP.
export async function provision() {
  const setup = random();
  await account.update(current => {
    if (current && "digest" in current) throw new StudioError("密码已设置，请在 Studio 修改。");
    return { setupHash: digest(setup), expires: Date.now() + 7 * 86400000 };
  });
  return setup;
}

function session(user: Password) {
  const payload = Date.now() + lifetime * 1000 + "." + random();
  return payload + "." + createHmac("sha256", user.signingKey).update(payload).digest("hex");
}
function valid(user: Password, value: string) {
  const [expiry, nonce, signature] = value.split(".");
  if (!/^\d{13}\.[a-f0-9]{64}\.[a-f0-9]{64}$/.test(value) || Number(expiry) <= Date.now()) return false;
  return same(signature, createHmac("sha256", user.signingKey).update(expiry + "." + nonce).digest("hex"));
}
export async function authorized(value?: string) {
  if (!value) return false;
  const { data } = await account.read();
  return !!data && "digest" in data && valid(data, value);
}

// Separate format and signing context. This cookie can only control public page rendering.
function controlsSignature(user: Password, expiry: string) {
  return createHmac("sha256", user.signingKey).update("project-controls:" + expiry).digest("hex");
}

export async function issueControls(session?: string) {
  if (!session) return;
  const { data } = await account.read();
  if (!data || !("digest" in data) || !valid(data, session)) return;
  const [expiry] = session.split(".");
  return { value: expiry + "." + controlsSignature(data, expiry), expires: new Date(Number(expiry)) };
}

export async function showControls(value?: string) {
  if (!value || !/^\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
  const [expiry, signature] = value.split(".");
  if (Number(expiry) <= Date.now()) return false;
  const { data } = await account.read();
  return !!data && "digest" in data && same(signature, controlsSignature(data, expiry));
}

export async function setupPassword(token: string, password: string) {
  const user = await account.update(async current => {
    if (!current || !("setupHash" in current) || current.expires <= Date.now() ||
        !same(current.setupHash, digest(token))) throw new StudioError("首次设置链接无效、已使用或已过期。");
    return credential(password);
  });
  if (!user || !("digest" in user)) throw new StudioError("密码设置失败。");
  return session(user);
}

export async function login(password: string, change?: { session: string; password: string }) {
  let accepted = false;
  const user = await account.update(async current => {
    if (!current || !("digest" in current)) return current;
    if (change && !valid(current, change.session)) return current;
    if (current.retryAt > Date.now()) throw new StudioError("尝试次数较多，请稍后再试。");
    if (!same(current.digest, await derive(password, current.salt))) {
      const failures = Math.min(current.failures + 1, 10);
      const delay = failures < 5 ? 0 : Math.min(300, 10 * (2 ** (failures - 5)));
      return { ...current, failures, retryAt: Date.now() + delay * 1000 };
    }
    accepted = true;
    if (change) {
      if (change.password === password) throw new StudioError("新密码不能与当前密码相同。");
      return credential(change.password);
    }
    return current.failures ? { ...current, failures: 0, retryAt: 0 } : current;
  });
  return accepted && user && "digest" in user ? session(user) : null;
}
