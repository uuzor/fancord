const DEFAULT_MAX_JSON_BYTES = 64 * 1024;
const TYPE_RE = /^[a-z][a-z0-9_-]{0,31}$/;
const KEY_RE = /^metadata\/[a-z][a-z0-9_-]{0,31}\/[0-9a-f]{64}\.json$/;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function error(status, code, message) {
  return json({ error: code, message }, status);
}

function hex(buffer) {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256(bytes) {
  return hex(await crypto.subtle.digest("SHA-256", bytes));
}

function authorized(request, env) {
  const expected = env.STORAGE_UPLOAD_TOKEN;
  if (!expected) return true;
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

async function uploadJson(request, env, url) {
  if (!authorized(request, env)) {
    return error(401, "unauthorized", "A valid storage upload token is required.");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return error(415, "unsupported_media_type", "Expected application/json.");
  }

  const maxBytes = Number(env.STORAGE_MAX_JSON_BYTES ?? DEFAULT_MAX_JSON_BYTES);
  const limitBytes = Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : DEFAULT_MAX_JSON_BYTES;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > limitBytes) {
    return error(413, "payload_too_large", `JSON metadata must be at most ${limitBytes} bytes.`);
  }

  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return error(400, "invalid_json", "Request body is not valid JSON.");
  }

  const type = envelope?.type;
  const owner = envelope?.owner;
  const value = envelope?.value;
  if (typeof type !== "string" || !TYPE_RE.test(type)) {
    return error(400, "invalid_type", "type must match [a-z][a-z0-9_-]{0,31}.");
  }
  if (typeof owner !== "string" || owner.length < 20 || owner.length > 100) {
    return error(400, "invalid_owner", "owner must be a Concordium account address.");
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return error(400, "invalid_value", "value must be a JSON object.");
  }

  const serialized = JSON.stringify(value);
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.byteLength > limitBytes) {
    return error(413, "payload_too_large", `JSON metadata must be at most ${limitBytes} bytes.`);
  }

  const digest = await sha256(bytes);
  const key = `metadata/${type}/${digest}.json`;
  const publicUrl = `${url.origin}/api/storage/${key}`;

  const existing = await env.DB.prepare(
    "SELECT key, url, sha256, size, type, owner, created_at FROM storage_objects WHERE key = ?",
  )
    .bind(key)
    .first();
  if (existing) {
    return json({ ...existing, existing: true }, 200);
  }

  let storage = "d1";
  let r2Key = null;
  let body = serialized;
  if (env.STORAGE) {
    await env.STORAGE.put(key, bytes, {
      httpMetadata: {
        contentType: "application/json",
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: { sha256: digest, type, owner },
    });
    storage = "r2";
    r2Key = key;
    body = null;
  }

  const createdAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO storage_objects
      (key, sha256, type, owner, content_type, size, url, body, r2_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      key,
      digest,
      type,
      owner,
      "application/json",
      bytes.byteLength,
      publicUrl,
      body,
      r2Key,
      createdAt,
    )
    .run();

  return json(
    {
      key,
      url: publicUrl,
      sha256: digest,
      size: bytes.byteLength,
      type,
      owner,
      storage,
      created_at: createdAt,
    },
    201,
  );
}

async function getObject(request, env, url) {
  let key;
  try {
    key = decodeURIComponent(url.pathname.slice("/api/storage/".length));
  } catch {
    return error(400, "invalid_key", "Invalid storage key.");
  }
  if (!KEY_RE.test(key)) {
    return error(400, "invalid_key", "Invalid storage key.");
  }

  const row = await env.DB.prepare(
    "SELECT key, sha256, content_type, body, r2_key FROM storage_objects WHERE key = ?",
  )
    .bind(key)
    .first();
  if (!row) return error(404, "not_found", "Object not found.");

  const etag = `"${row.sha256}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ...CORS, etag } });
  }

  const headers = {
    ...CORS,
    "content-type": row.content_type,
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
    etag,
  };

  if (env.STORAGE && row.r2_key) {
    const object = await env.STORAGE.get(row.r2_key);
    if (object) return new Response(object.body, { headers });
  }
  if (row.body) return new Response(row.body, { headers });
  return error(404, "not_found", "Object body not found.");
}

async function listObjects(env, url) {
  const owner = url.searchParams.get("owner");
  const type = url.searchParams.get("type");
  const requestedLimit = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 200)
    : 50;

  const clauses = [];
  const values = [];
  if (owner) {
    clauses.push("owner = ?");
    values.push(owner);
  }
  if (type) {
    if (!TYPE_RE.test(type)) return error(400, "invalid_type", "Invalid type filter.");
    clauses.push("type = ?");
    values.push(type);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const statement = env.DB.prepare(
    `SELECT key, url, sha256, type, owner, size, created_at
       FROM storage_objects ${where}
      ORDER BY created_at DESC
      LIMIT ?`,
  ).bind(...values, limit);

  const { results } = await statement.all();
  return json({ objects: results ?? [] });
}

export async function handleStorageRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (!env.DB) {
    return error(503, "storage_unavailable", "D1 binding DB is not configured.");
  }

  const url = new URL(request.url);
  if (url.pathname === "/api/storage/health" && request.method === "GET") {
    return json({
      ok: true,
      d1: true,
      r2: Boolean(env.STORAGE),
      upload_auth: Boolean(env.STORAGE_UPLOAD_TOKEN),
    });
  }
  if (url.pathname === "/api/storage/json" && request.method === "POST") {
    return uploadJson(request, env, url);
  }
  if (url.pathname === "/api/storage/objects" && request.method === "GET") {
    return listObjects(env, url);
  }
  if (url.pathname.startsWith("/api/storage/") && request.method === "GET") {
    return getObject(request, env, url);
  }
  return error(404, "not_found", "Storage route not found.");
}
