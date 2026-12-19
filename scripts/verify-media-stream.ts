// node --conditions=react-server --import tsx scripts/verify-media-stream.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import sharp from "sharp";
import { readObject, storeVerified } from "../src/lib/media-storage";
import { digest, objectKey, productCover } from "../src/lib/media-validation";

async function verify() {
  assert.notEqual(process.env.NODE_ENV, "production");
  const key = objectKey(randomUUID(), randomUUID());
  const bytes = await sharp({ create: { width: 640, height: 320, channels: 3, background: "black" } }).webp().toBuffer();
  const hash = digest(bytes);
  let mode = "normal", gets = 0;
  const server = createServer((req, res) => {
    if (req.method === "PUT") {
      assert.equal(req.headers["if-none-match"], "*");
      req.resume();
      res.writeHead(412).end();
      return;
    }
    gets++;
    res.writeHead(200, {
      "Content-Type": mode === "mime" ? "text/html" : "image/webp",
      "Content-Length": mode === "size" ? bytes.length + 1 : bytes.length,
    });
    res.write(bytes.subarray(0, 8));
    if (mode === "stall") return;
    if (mode === "short") return res.end();
    setTimeout(() => res.end(mode === "corrupt" ? Buffer.alloc(bytes.length - 8) : bytes.subarray(8)), 25);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert(address && typeof address !== "string");
    Object.assign(process.env, {
      MEDIA_S3_ENDPOINT: "http://127.0.0.1:" + address.port,
      MEDIA_S3_REGION: "us-east-1", MEDIA_S3_BUCKET: "test-media",
      MEDIA_S3_ACCESS_KEY: randomUUID(), MEDIA_S3_SECRET_KEY: randomUUID(),
    });
    const read = (signal = new AbortController().signal) => readObject(key, hash, bytes.length, signal);
    const first = new AbortController();
    const cancelled = assert.rejects(read(first.signal));
    const others = Promise.all(Array.from({ length: 6 }, () => read()));
    first.abort();
    await cancelled;
    const results = await others;
    assert.equal(gets, 1);
    for (const result of results) assert(bytes.equals(result));
    const signal = new AbortController().signal;
    const thumbnail = await productCover(results[0], hash, signal);
    const metadata = await sharp(thumbnail).metadata();
    assert.deepEqual([metadata.width, metadata.height, metadata.format], [240, 120, "webp"]);
    const firstBody = new Uint8Array(await new Response(results[0]).arrayBuffer());
    firstBody.fill(0);
    assert(bytes.equals(results[1]));
    await assert.rejects(readObject(key, hash, 8388609, signal));
    await assert.rejects(readObject("../invalid", hash, bytes.length, signal));
    assert.equal(gets, 1);
    await storeVerified(key, bytes, hash);
    assert.equal(gets, 2);
    mode = "corrupt";
    await assert.rejects(storeVerified(key, bytes, hash));
    for (mode of ["corrupt", "mime", "size", "short"]) await assert.rejects(read());
    mode = "stall";
    const last = new AbortController();
    const request = once(server, "request");
    const failure = assert.rejects(read(last.signal));
    const [, response] = await request;
    const closed = once(response, "close", { signal: AbortSignal.timeout(2000) });
    last.abort();
    await Promise.all([closed, failure]);
    const start = performance.now();
    await assert.rejects(read());
    const elapsed = performance.now() - start;
    assert(elapsed >= 9000 && elapsed < 13000);
    mode = "normal";
    assert(bytes.equals(await read()));
    console.log("PASS shared GET, cancellation, isolated bodies, cover, bounds, conflict readback, invalid streams, deadline and recovery", Math.round(elapsed));
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

verify().catch(() => {
  console.error("Media stream verification failed.");
  process.exitCode = 1;
});
