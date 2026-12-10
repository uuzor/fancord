/* global process, console, fetch */

import { createHash } from "node:crypto";

const base = (process.env.STORAGE_BASE_URL ?? "https://encore-frontend.vic-ezealor.workers.dev").replace(/\/$/, "");
const token = process.env.STORAGE_UPLOAD_TOKEN ?? "";
const owner = process.env.STORAGE_OWNER ?? "4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A";

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function readJson(response) {
  const text = await response.text();
  try {
    return { text, json: JSON.parse(text) };
  } catch {
    return { text, json: null };
  }
}

const health = await fetch(`${base}/api/storage/health`);
const healthBody = await readJson(health);
console.log("health", health.status, healthBody.json);

if (!token) {
  console.log("STORAGE_UPLOAD_TOKEN not set; skipping upload checks.");
  process.exit(0);
}

const value = {
  version: 1,
  type: "profile",
  name: "Storage smoke test",
  handle: "@storage-smoke",
  description: "Temporary metadata written by scripts/storage-smoke.mjs.",
  links: {},
  image: null,
};
const serialized = JSON.stringify(value);
const expectedHash = sha256(serialized);

const upload = await fetch(`${base}/api/storage/json`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({ type: "profile", owner, value }),
});
const uploadBody = await readJson(upload);
console.log("upload", upload.status, uploadBody.json);
if (upload.status !== 200 && upload.status !== 201) process.exit(1);
if (uploadBody.json?.sha256 !== expectedHash) {
  console.error("upload hash mismatch");
  process.exit(1);
}

const read = await fetch(uploadBody.json.url);
const readText = await read.text();
console.log("read", read.status, "bytes", readText.length);
if (read.status !== 200 || sha256(readText) !== expectedHash) {
  console.error("read hash mismatch");
  process.exit(1);
}

const unauthorized = await fetch(`${base}/api/storage/json`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ type: "profile", owner, value }),
});
console.log("unauthorized write", unauthorized.status);
if (unauthorized.status !== 401) process.exit(1);

const list = await fetch(`${base}/api/storage/objects?type=profile&limit=5`);
const listBody = await readJson(list);
console.log("list", list.status, listBody.json?.objects?.length ?? 0);

console.log("storage smoke passed");
