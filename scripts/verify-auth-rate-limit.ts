// Run under the disposable PostgreSQL integration controller with a loopback
// Redis fixture. Never accept an external store or a development database.
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { connect, createServer, type Socket } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { POST } from "../src/app/api/auth/[...all]/route";
import { NextRequest } from "next/server";
import { POST as onboard } from "../src/app/api/staff/onboarding/route";
import { POST as activate } from "../src/app/api/staff/activation/route";
import { prisma } from "../src/lib/prisma";

const db = new URL(process.env.DATABASE_URL!);
const store = new URL(process.env.AUTH_RATE_REDIS_URL!);
const run = process.env.INVENTORY_TEST_RUN!;
const origin = process.env.BETTER_AUTH_URL!;
assert.equal(process.env.NODE_ENV, "test");
assert.match(run, /^[0-9a-f-]{36}$/);
assert.equal(db.hostname, "127.0.0.1");
assert(db.port && db.port !== "55432");
assert.equal(db.pathname, "/receive_verify_" + run.replaceAll("-", ""));
assert.equal(db.pathname, "/" + process.env.INVENTORY_TEST_DATABASE);
assert.equal(origin, "http://127.0.0.1:3000");
assert.equal(store.protocol, "redis:");
assert.equal(store.hostname, "127.0.0.1");
assert(Number(store.port) > 1024 && !store.username && !store.password);
assert.match(process.env.AUTH_RATE_PROXY_TOKEN!, /^[0-9a-f]{64}$/);

type Probe = { id: number; ip?: string; email?: string; forged?: boolean; invitation?: string; setup?: boolean };
type Reply = { id: number; status: number; retry: number; valid: boolean };

async function probe({ id, ip, email, forged, invitation, setup }: Probe) {
  const headers = new Headers({ origin, "content-type": "application/json",
    "x-forwarded-for": "198.51.100." + id, "x-aafiyat-verified-ip": "192.0.2." + id });
  if (ip) {
    headers.set("x-aafiyat-client-ip", ip);
    headers.set("x-aafiyat-proxy-token", forged ? "invalid" : process.env.AUTH_RATE_PROXY_TOKEN!);
  }
  let response: Response;
  if (invitation || setup) {
    headers.set("x-staff-onboarding", "1");
    const body = setup ? { operation: "setup", password: randomUUID() } :
      { operation: "start", invitationId: invitation, secret: randomBytes(32).toString("base64url") };
    const route = setup ? activate : onboard;
    response = await route(new NextRequest(origin + "/api/staff/" + (setup ? "activation" : "onboarding"),
      { method: "POST", headers, body: JSON.stringify(body) }));
  } else {
    response = await POST(new Request(origin + "/api/auth/" + (email ? "sign-in/email" : "two-factor/verify-totp"), {
      method: "POST", headers,
      body: JSON.stringify(email ? { email, password: randomUUID() } : { code: "000000" }),
    }));
  }
  const retry = Number(response.headers.get("retry-after"));
  const valid = !!response.headers.get("cache-control")?.includes("no-store") &&
    (response.status === 401 || response.status === 200 || (Number.isInteger(retry) && retry > 0 &&
      response.headers.get("x-retry-after") === String(retry)));
  await response.body?.cancel();
  process.send!({ id, status: response.status, retry, valid });
}

const cases: string[] = [];
function passed(name: string) {
  cases.push(name);
  console.log("PASS " + name);
}

async function verify() {
  const [identity] = await prisma.$queryRaw<{ db: string; count: bigint }[]>`SELECT current_database() db,
    (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) AS count`;
  assert.equal(identity.db, process.env.INVENTORY_TEST_DATABASE);
  assert.equal(identity.count, BigInt(13));
  assert.equal(await prisma.user.count(), 0);

  // Pause only this test's transport. Never stop, flush or reconfigure Redis.
  let stalled = false;
  const sockets = new Set<Socket>();
  const relay = createServer(client => {
    const upstream = connect(Number(store.port), "127.0.0.1");
    for (const socket of [client, upstream]) {
      sockets.add(socket);
      socket.on("error", () => socket.destroy());
      socket.on("close", () => {
        sockets.delete(socket);
        client.destroy();
        upstream.destroy();
      });
    }
    client.on("data", chunk => { if (!stalled) upstream.write(chunk); });
    upstream.pipe(client);
  });
  await new Promise<void>((resolve, reject) => relay.once("error", reject).listen(0, "127.0.0.1", resolve));
  const address = relay.address();
  assert(address && typeof address === "object");
  const workers = [0, 1].map(() => fork(process.argv[1], ["--instance"], {
    env: { ...process.env, AUTH_RATE_REDIS_URL: "redis://127.0.0.1:" + address.port },
    silent: true, windowsHide: true,
  }));
  let sequence = 0;
  const pending = new Map<number, (reply: Reply) => void>();
  for (const worker of workers) worker.on("message", (reply: Reply) => pending.get(reply.id)?.(reply));
  async function request(options: Omit<Probe, "id"> = {}) {
    const id = ++sequence;
    const reply = await new Promise<Reply>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Child deadline")), 15000);
      pending.set(id, value => { clearTimeout(timer); pending.delete(id); resolve(value); });
      workers[id % 2].send({ id, ...options });
    });
    assert(reply.valid);
    return reply;
  }
  try {
    const attempts = await Promise.all(Array.from({ length: 12 }, (_, i) => request(
      i % 3 === 0 ? {} : i % 3 === 1 ? { ip: "192.0.2." + i, forged: true } : { ip: "192.0.2.1, 192.0.2.2" })));
    assert.equal(attempts.filter(r => r.status === 401).length, 3);
    assert.equal(attempts.filter(r => r.status === 429 && r.retry <= 10).length, 9);
    passed("two independent processes share a three-request TOTP threshold despite forged or missing IPs");

    for (const ip of ["192.0.2.9", "::ffff:192.0.2.9", "192.0.2.9"]) assert.equal((await request({ ip })).status, 401);
    assert.equal((await request({ ip: "192.0.2.9" })).status, 429);
    for (let i = 1; i <= 4; i++) assert.equal((await request({ ip: "2001:db8::" + i })).status, i === 4 ? 429 : 401);
    passed("trusted proxy separates clients and groups mapped IPv4 and IPv6 prefixes");

    const email = randomUUID() + "@example.invalid";
    for (let i = 1; i <= 9; i++) {
      const reply = await request({ ip: "203.0.113." + i, email: i % 2 ? email : email.toUpperCase() });
      assert.equal(reply.status, i === 9 ? 429 : 401);
      if (i === 9) assert(reply.retry > 10 && reply.retry <= 60);
    }
    assert.equal((await request({ ip: "203.0.113.9", email: randomUUID() + "@example.invalid" })).status, 401);
    passed("normalized account budget spans IPs without blocking a different account");

    for (let i = 1; i <= 16; i++) {
      const reply = await request({ invitation: randomUUID() });
      assert.equal(reply.status, i === 16 ? 429 : 200);
    }
    const invitation = randomUUID();
    for (let i = 1; i <= 9; i++) {
      const reply = await request({ invitation, ip: "192.0.2." + i });
      assert.equal(reply.status, i === 9 ? 429 : 200);
    }
    const setups = await Promise.all(Array.from({ length: 16 }, () => request({ setup: true })));
    assert.equal(setups.filter(r => r.status === 429).length, 1);
    assert.equal(setups.filter(r => r.status === 200).length, 15);
    passed("staff invitation and setup routes enforce separate shared thresholds");

    stalled = true;
    const start = Date.now();
    const outage = await Promise.all([request(), request(), request({ setup: true }), request({ invitation })]);
    assert(outage.every(r => r.status === 503));
    assert(Date.now() - start < 4000);
    stalled = false;
    await delay(1200);
    for (const ip of ["192.0.2.70", "192.0.2.71"]) assert.equal((await request({ ip })).status, 401);
    passed("unresponsive Redis fails closed within deadline and both clients reconnect");

    await delay(10100);
    assert.equal((await request()).status, 401);
    passed("expired IP counter permits recovery");
    await delay(50100);
    assert.equal((await request({ email, ip: "203.0.113.10" })).status, 401);
    passed("account restriction expires without operator intervention");
    assert.equal(await prisma.user.count(), 0);
  } finally {
    for (const worker of workers) worker.kill();
    for (const socket of sockets) socket.destroy();
    relay.close();
  }
}

if (process.argv.includes("--instance")) {
  process.on("message", (message: Probe) => { void probe(message).catch(() => process.exit(1)); });
} else {
  verify().then(() => writeFileSync(process.env.INVENTORY_TEST_RESULTS!, JSON.stringify({ status: "PASSED", cases })))
    .catch(error => {
      console.error("Limiter verification failed after", cases.length, "groups", error.code);
      writeFileSync(process.env.INVENTORY_TEST_RESULTS!, JSON.stringify({ status: "FAILED", cases }));
      process.exitCode = 1;
    }).finally(() => prisma.$disconnect());
}
