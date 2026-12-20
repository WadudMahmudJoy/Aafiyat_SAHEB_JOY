import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@redis/client";
import { APIError } from "better-auth/api";

type Rule = { window: number; max: number };
const url = process.env.AUTH_RATE_REDIS_URL;
// Only unconfigured development and test processes retain native local limiting.
const distributed = process.env.NODE_ENV === "production" || url !== undefined;
const verified = "x-aafiyat-verified-ip";
const proof = "x-aafiyat-proxy-token";

export function clientAddress(headers: Headers) {
  const expected = process.env.AUTH_RATE_PROXY_TOKEN;
  const supplied = headers.get(proof);
  const ip = headers.get("x-aafiyat-client-ip");
  if (!expected || expected === process.env.BETTER_AUTH_SECRET ||
    !/^[a-f0-9]{64}$/.test(expected) || !supplied || !/^[a-f0-9]{64}$/.test(supplied) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied)) || !ip || ip.includes("%") || !isIP(ip)) return null;
  if (isIP(ip) === 4) return ip;
  const canonical = new URL("http://[" + ip + "]").hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical);
  if (!mapped) {
    // Group rotating IPv6 interface addresses by /64 on staff and native routes alike.
    const [left, right] = canonical.split("::");
    const prefix = left ? left.split(":") : [];
    const suffix = right ? right.split(":") : [];
    const groups = prefix.concat(Array(8 - prefix.length - suffix.length).fill("0"), suffix);
    return groups.slice(0, 4).join(":") + "::";
  }
  return mapped.slice(1).flatMap(part => [parseInt(part, 16) >> 8, parseInt(part, 16) & 255]).join(".");
}

export const authIpOptions = { ipAddressHeaders: [verified], ipv6Subnet: 64 };

export function authRequest(request: Request) {
  const headers = new Headers(request.headers);
  const ip = clientAddress(headers);
  headers.delete(verified);
  headers.delete(proof);
  headers.delete("x-aafiyat-client-ip");
  if (ip) headers.set(verified, ip);
  // Next can wrap its Request in a proxy. Pass the original body stream once,
  // without treating that proxy as an Undici Request or buffering credentials.
  const init = { method: request.method, headers, body: request.body, signal: request.signal, duplex: "half" };
  return new Request(request.url, init);
}

// Preserve Better Auth's IP inactivity window. Identity windows are fixed
// from the first attempt. Denied requests never extend either expiry.
const script = `
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
local ttl = redis.call('PTTL', KEYS[1])
if ttl == -1 or ttl > tonumber(ARGV[2]) then return -1 end
if count >= tonumber(ARGV[1]) then return math.max(1, ttl) end
if count == 0 or ARGV[3] == 'rolling' then
  redis.call('SET', KEYS[1], count+1, 'PX', ARGV[2])
else
  redis.call('INCR', KEYS[1])
end
return 0`;

function connect() {
  if (!url) throw new Error();
  const target = new URL(url);
  if (target.search || target.hash || !target.hostname ||
    !(target.protocol === "rediss:" || (process.env.NODE_ENV !== "production" &&
      target.protocol === "redis:" && target.hostname === "127.0.0.1")) ||
    (process.env.NODE_ENV === "production" && !target.password)) throw new Error();

  const client = createClient({
    url, disableOfflineQueue: true, commandsQueueMaxLength: 128,
    socket: { connectTimeout: 800, reconnectStrategy: false },
  });
  // Commands report failures below. Never log raw transport errors or URLs.
  client.on("error", () => {});
  const ready = client.connect().then(() => client.unref());
  return { client, ready, pending: 0 };
}

let shared: ReturnType<typeof connect> | undefined;
let retryAt = 0;

export class RateLimitError extends Error {
  constructor(readonly retryAfter: number, readonly status: 429 | 503 = 429) {
    super(status === 429 ? "Too many requests. Try again later." : "Authentication temporarily unavailable.");
  }
}

export function retryHeaders(seconds: number) {
  return { "Retry-After": String(seconds), "X-Retry-After": String(seconds), "Cache-Control": "private, no-store" };
}

export function limitResponse(error: RateLimitError, headers = {}) {
  return Response.json({ ok: false, message: error.message }, {
    status: error.status, headers: { ...headers, ...retryHeaders(error.retryAfter) },
  });
}

async function charge(scope: string, subject: string, rule: Rule, rolling = false) {
  if (!distributed) return;
  const unavailable = new RateLimitError(2, 503);
  if (Date.now() < retryAt) throw unavailable;
  let connection: ReturnType<typeof connect>;
  try {
    connection = shared ??= connect();
  } catch {
    retryAt = Date.now() + 1000;
    throw unavailable;
  }
  if (connection.pending >= 128) throw unavailable;
  connection.pending++;
  let timer: NodeJS.Timeout | undefined;
  let wait: unknown;
  try {
    const key = createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
      .update("aafiyat:auth-rate:v1\0").update(scope).update("\0").update(subject).digest("hex");
    const command = connection.ready.then(() => connection.client.eval(script, {
      keys: ["aafiyat:rate:v1:" + key],
      arguments: [String(rule.max), String(rule.window * 1000), rolling ? "rolling" : "fixed"],
    }));
    wait = await Promise.race([command, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(unavailable), 1500);
    })]);
    if (typeof wait !== "number" || !Number.isSafeInteger(wait) || wait < 0 || wait > rule.window * 1000) throw unavailable;
  } catch {
    if (shared === connection) {
      shared = undefined;
      retryAt = Date.now() + 1000;
      if (connection.client.isOpen) connection.client.destroy();
    }
    throw unavailable;
  } finally {
    clearTimeout(timer);
    connection.pending--;
  }
  if (wait) throw new RateLimitError(Math.ceil(wait / 1000));
}

export const authRateLimit = {
  enabled: true,
  customStorage: distributed ? {
    async consume(key: string, rule: Rule) {
      // Bound path cardinality even for arbitrary requests to the catch-all route.
      const split = key.indexOf("|");
      const path = key.slice(split + 1);
      const known = ["/sign-in/email", "/sign-up/email", "/two-factor/verify-totp", "/get-session", "/sign-out"];
      const group = known.includes(path) ? path : "other:" + rule.window + ":" + rule.max;
      try {
        await charge("ip:" + group, key.slice(0, split), rule, true);
        return { allowed: true, retryAfter: null };
      } catch (error) {
        if (error instanceof RateLimitError && error.status === 429) {
          return { allowed: false, retryAfter: error.retryAfter };
        }
        throw new RateLimitError(2, 503);
      }
    },
  } : undefined,
};

export async function limitAccount(scope: "password" | "totp" | "owner-setup", account: string) {
  try {
    await charge(scope, account, { window: 60, max: scope === "totp" ? 6 : 8 });
  } catch (error) {
    if (!(error instanceof RateLimitError)) throw error;
    throw new APIError(error.status === 429 ? "TOO_MANY_REQUESTS" : "SERVICE_UNAVAILABLE",
      { message: error.message }, retryHeaders(error.retryAfter));
  }
}

export async function limitStaff(headers: Headers, operation: string, identity?: string) {
  const ip = clientAddress(headers) ?? "unverified";
  await charge("staff-ip:" + operation, ip, { window: 10, max: operation === "status" ? 40 : 15 });
  if (identity) await charge("staff-id:" + operation, identity, { window: 60, max: 8 });
}
