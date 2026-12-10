import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createServer } from 'node:http';

import { ApiError } from './errors.js';
import type { VerificationService } from './service.js';
import { isRecord } from './util.js';

const MAX_BODY_BYTES = 1_000_000;

export interface AppOptions {
  corsOrigin?: string;
}

function corsHeaders(res: ServerResponse, origin: string): void {
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: Record<string, unknown>,
  corsOrigin: string,
): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(body));
  corsHeaders(res, corsOrigin);
  res.end(body);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw new ApiError(413, 'body_too_large', 'Request body is too large.');
    }
    chunks.push(buffer);
  }
  if (size === 0) {
    throw new ApiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    throw new ApiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  if (!isRecord(parsed)) {
    throw new ApiError(400, 'invalid_json', 'Request body must be a JSON object.');
  }
  return parsed;
}

function sendError(res: ServerResponse, error: unknown, corsOrigin: string): void {
  if (error instanceof ApiError) {
    sendJson(
      res,
      error.status,
      { error: { code: error.code, message: error.message } },
      corsOrigin,
    );
    return;
  }
  console.error('unhandled request error', error);
  sendJson(
    res,
    500,
    { error: { code: 'internal_error', message: 'Internal server error.' } },
    corsOrigin,
  );
}

function routeId(path: string, suffix = ''): string | null {
  const prefix = '/v1/verification/requests/';
  if (!path.startsWith(prefix)) return null;
  const tail = path.slice(prefix.length);
  if (suffix !== '') {
    if (!tail.endsWith(suffix)) return null;
    const id = tail.slice(0, -suffix.length);
    return id.length > 0 && !id.includes('/') ? decodeURIComponent(id) : null;
  }
  return tail.length > 0 && !tail.includes('/') ? decodeURIComponent(tail) : null;
}

export function createApp(service: VerificationService, options: AppOptions = {}): Server {
  const corsOrigin = options.corsOrigin ?? '*';

  return createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const path = url.pathname.replace(/\/+$/, '') || '/';

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          corsHeaders(res, corsOrigin);
          res.end();
          return;
        }

        if (req.method === 'GET' && path === '/healthz') {
          sendJson(res, 200, { status: 'ok' }, corsOrigin);
          return;
        }

        if (req.method === 'GET' && path === '/v1/config') {
          sendJson(res, 200, service.getPublicConfig(), corsOrigin);
          return;
        }

        if (req.method === 'GET') {
          const id = routeId(path);
          if (id !== null) {
            sendJson(res, 200, service.getRequest(id), corsOrigin);
            return;
          }
          throw new ApiError(404, 'not_found', 'Route not found.');
        }

        if (req.method === 'POST' && path === '/v1/verification/requests') {
          const body = await readJson(req);
          const account = body.account;
          const purpose = body.purpose ?? 'fan';
          const profileId = body.profile_id ?? null;
          if (typeof account !== 'string') {
            throw new ApiError(400, 'invalid_account', 'account is required.');
          }
          if (typeof purpose !== 'string') {
            throw new ApiError(400, 'invalid_purpose', 'purpose must be a string.');
          }
          if (profileId !== null && (typeof profileId !== 'number' || !Number.isInteger(profileId))) {
            throw new ApiError(400, 'invalid_profile_id', 'profile_id must be an integer.');
          }
          const result = service.createRequest({ account, purpose, profileId });
          sendJson(res, 201, result, corsOrigin);
          return;
        }

        if (req.method === 'POST') {
          const id = routeId(path, '/verify');
          if (id !== null) {
            const body = await readJson(req);
            const presentation = body.presentation ?? body;
            const result = await service.verify(id, presentation);
            sendJson(res, 200, result, corsOrigin);
            return;
          }
          throw new ApiError(404, 'not_found', 'Route not found.');
        }

        throw new ApiError(404, 'not_found', 'Route not found.');
      } catch (error) {
        sendError(res, error, corsOrigin);
      }
    })();
  });
}
