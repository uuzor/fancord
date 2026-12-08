import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createServer } from 'node:http';

import { decodeAccountAddress } from './params.js';
import type { SubmitPurpose, Submitter } from './submitter.js';

const MAX_BODY_BYTES = 64 * 1024;

export interface SignerServerOptions {
  token: string;
  submitter: Submitter;
}

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(body));
  res.end(body);
}

function authorized(req: IncomingMessage, token: string): boolean {
  const header = req.headers.authorization;
  if (header === undefined) return false;
  const expected = Buffer.from(`Bearer ${token}`, 'utf8');
  const actual = Buffer.from(header, 'utf8');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error('request body is too large');
    chunks.push(buffer);
  }
  if (size === 0) throw new Error('request body must be JSON');
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('request body must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function expiryMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function auditId(
  purpose: SubmitPurpose,
  account: string,
  profileId: number | null,
  expiresAtMs: number,
): string {
  return createHash('sha256')
    .update(`${purpose}:${profileId ?? ''}:${account}:${expiresAtMs}`)
    .digest('hex');
}

export function createSignerServer(options: SignerServerOptions): Server {
  return createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const path = url.pathname.replace(/\/+$/, '') || '/';

        if (req.method === 'GET' && path === '/healthz') {
          sendJson(res, 200, { status: 'ok' });
          return;
        }

        if (path !== '/record-fan-verification') {
          sendJson(res, 404, { error: { code: 'not_found', message: 'Route not found.' } });
          return;
        }
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST');
          sendJson(res, 405, {
            error: { code: 'method_not_allowed', message: 'Use POST.' },
          });
          return;
        }
        if (!authorized(req, options.token)) {
          sendJson(res, 401, {
            error: { code: 'unauthorized', message: 'Missing or invalid bearer token.' },
          });
          return;
        }

        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch (error) {
          sendJson(res, 400, {
            error: { code: 'invalid_json', message: String(error) },
          });
          return;
        }

        const account = body.account;
        if (typeof account !== 'string') {
          sendJson(res, 400, {
            error: { code: 'invalid_account', message: 'account is required.' },
          });
          return;
        }
        try {
          decodeAccountAddress(account);
        } catch (error) {
          sendJson(res, 400, {
            error: { code: 'invalid_account', message: String(error) },
          });
          return;
        }

        const expiresAtMs = expiryMs(body.expires_at);
        if (expiresAtMs === null || expiresAtMs <= Date.now()) {
          sendJson(res, 400, {
            error: {
              code: 'invalid_expiry',
              message: 'expires_at must be a future timestamp in milliseconds or ISO-8601.',
            },
          });
          return;
        }

        const purpose: unknown = body.purpose ?? 'fan';
        if (purpose !== 'fan' && purpose !== 'club_manager') {
          sendJson(res, 400, {
            error: {
              code: 'invalid_purpose',
              message: 'purpose must be fan or club_manager.',
            },
          });
          return;
        }

        let profileId: number | null = null;
        if (purpose === 'club_manager') {
          const raw = body.profile_id;
          if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 0) {
            sendJson(res, 400, {
              error: {
                code: 'invalid_profile_id',
                message: 'profile_id must be a non-negative integer for club_manager.',
              },
            });
            return;
          }
          profileId = raw;
        }

        try {
          const result = await options.submitter.submit({
            purpose,
            account,
            profileId,
            expiresAtMs,
          });
          sendJson(res, 200, {
            tx_hash: result.txHash,
            audit_id: auditId(purpose, account, profileId, expiresAtMs),
          });
        } catch (error) {
          sendJson(res, 502, {
            error: {
              code: 'record_failed',
              message: error instanceof Error ? error.message : String(error),
            },
          });
        }
      } catch (error) {
        sendJson(res, 500, {
          error: {
            code: 'internal_error',
            message: error instanceof Error ? error.message : String(error),
          },
        });
      }
    })();
  });
}
