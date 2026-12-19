import "server-only";
import { createHash } from "node:crypto";
import type { Readable } from "node:stream";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { reject, validObjectKey } from "./media-validation";

const MAX_BYTES = 8 * 1024 * 1024;
type Bytes = Uint8Array<ArrayBuffer>;
type Flight = { controller: AbortController; readers: number; result: Promise<Bytes> };
type Store = { config: string; bucket: string; client: S3Client; pending: Map<string, Flight> };
let current: Store | undefined;

function storage(): Store {
  const endpoint = process.env.MEDIA_S3_ENDPOINT, bucket = process.env.MEDIA_S3_BUCKET,
    region = process.env.MEDIA_S3_REGION, accessKeyId = process.env.MEDIA_S3_ACCESS_KEY,
    secretAccessKey = process.env.MEDIA_S3_SECRET_KEY;
  if (!endpoint || !bucket || !region || !accessKeyId || !secretAccessKey)
    reject("STORAGE", "Object storage is not configured. No upload has been confirmed.");
  const url = new URL(endpoint);
  const local = process.env.NODE_ENV !== "production" && ["127.0.0.1","localhost"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) reject("STORAGE", "Invalid storage configuration.");

  const config = JSON.stringify([url.origin, bucket, region, accessKeyId, secretAccessKey]);
  if (current?.config === config) return current;
  const client = new S3Client({
    endpoint: url.origin, region, credentials: { accessKeyId, secretAccessKey }, forcePathStyle: true,
    maxAttempts: 2, requestHandler: { connectionTimeout: 3000, requestTimeout: 10000, throwOnRequestTimeout: true },
  });
  current?.client.destroy();
  current = { config, bucket, client, pending: new Map() };
  return current;
}

export function storageConfigured() {
  return ["MEDIA_S3_ENDPOINT","MEDIA_S3_BUCKET","MEDIA_S3_REGION","MEDIA_S3_ACCESS_KEY","MEDIA_S3_SECRET_KEY"].every(k => !!process.env[k]);
}

function validate(key: string, hash: string, size: number) {
  if (!validObjectKey(key) || !/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES)
    reject("STORAGE", "Invalid stored image.");
}

// Stream into the digest. Upload readback needs no copy. Never release a prefix before verification.
async function verify(store: Store, key: string, hash: string, size: number, signal: AbortSignal, output?: Bytes) {
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(10000)]);
  const response = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: key }), { abortSignal });
  const body = response.Body as Readable | undefined;
  if (!body) reject("STORAGE", "Missing stored image.");
  const close = () => body.destroy();
  abortSignal.addEventListener("abort", close, { once: true });
  try {
    abortSignal.throwIfAborted();
    if (response.ContentType !== "image/webp" || response.ContentLength !== size)
      reject("STORAGE", "Stored image verification failed.");
    const digest = createHash("sha256");
    let offset = 0;
    for await (const part of body as AsyncIterable<Uint8Array>) {
      if (offset + part.byteLength > size) reject("STORAGE", "Stored image exceeds the read limit.");
      digest.update(part);
      output?.set(part, offset);
      offset += part.byteLength;
    }
    abortSignal.throwIfAborted();
    if (offset !== size || digest.digest("hex") !== hash) reject("STORAGE", "Stored image verification failed.");
  } finally {
    abortSignal.removeEventListener("abort", close);
    close();
  }
}

// Share only overlapping verified reads, never permissions, settled objects or failed results.
export async function readObject(key: string, hash: string, size: number, signal: AbortSignal) {
  validate(key, hash, size);
  signal.throwIfAborted();
  const store = storage();
  const id = [key, hash, size].join(":");
  let flight = store.pending.get(id);
  if (!flight) {
    if (store.pending.size >= 32) reject("STORAGE", "Storage busy.");
    const controller = new AbortController();
    const bytes = new Uint8Array(size);
    const result = verify(store, key, hash, size, controller.signal, bytes)
      .then(() => bytes)
      .finally(() => {
        if (store.pending.get(id)?.controller === controller) store.pending.delete(id);
      });
    flight = { controller, readers: 0, result };
    store.pending.set(id, flight);
  }
  const shared = flight;
  shared.readers++;
  try {
    return await new Promise<Bytes>((resolve, fail) => {
      const cancel = () => fail(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      shared.result.then(resolve, fail).finally(() => signal.removeEventListener("abort", cancel));
    });
  } finally {
    if (--shared.readers === 0 && store.pending.get(id) === shared) {
      store.pending.delete(id);
      shared.controller.abort();
    }
  }
}

export async function storeVerified(key: string, bytes: Buffer, hash: string) {
  validate(key, hash, bytes.length);
  const store = storage();
  try {
    await store.client.send(new PutObjectCommand({
      Bucket: store.bucket, Key: key, Body: bytes, ContentType: "image/webp", IfNoneMatch: "*",
    }));
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 412) throw error;
  }
  // A conditional conflict still requires independent verification against the encoder's hash.
  await verify(store, key, hash, bytes.length, AbortSignal.timeout(10000));
}

export async function deleteObject(key: string) {
  if (!validObjectKey(key)) reject();
  const { bucket, client } = storage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
