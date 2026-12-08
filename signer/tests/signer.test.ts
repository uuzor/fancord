import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, test } from 'node:test';

import { createSignerServer } from '../src/server.js';
import type { SubmitInput, SubmitResult, Submitter } from '../src/submitter.js';

const ACCOUNT = '4a61Q64Hh7LhFYGRmedn8LPnTzfcYoX7RL7bweExE863bhRb7A';
const TOKEN = 'test-token';

class FakeSubmitter implements Submitter {
  calls: SubmitInput[] = [];
  failure: Error | null = null;

  async submit(input: SubmitInput): Promise<SubmitResult> {
    this.calls.push(input);
    if (this.failure !== null) throw this.failure;
    return { txHash: 'a'.repeat(64), outputTail: 'ok' };
  }
}

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(
  baseUrl: string,
  method: string,
  path: string,
  body?: Record<string, unknown>,
  token: string | null = TOKEN,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token !== null) headers.Authorization = `Bearer ${token}`;
  const init: RequestInit = { method, headers };
  if (body !== undefined) init.body = JSON.stringify(body);
  const response = await fetch(`${baseUrl}${path}`, init);
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

describe('signer service', () => {
  let submitter: FakeSubmitter;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    submitter = new FakeSubmitter();
    server = createSignerServer({ token: TOKEN, submitter });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    await closeServer(server);
  });

  test('health check is public', async () => {
    const result = await request(baseUrl, 'GET', '/healthz', undefined, null);
    assert.equal(result.status, 200);
    assert.equal(result.body.status, 'ok');
  });

  test('missing bearer token is rejected', async () => {
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {}, null);
    assert.equal(result.status, 401);
    assert.equal((result.body.error as Record<string, unknown>).code, 'unauthorized');
  });

  test('invalid account is rejected before submission', async () => {
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: 'not-an-account',
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    });
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'invalid_account');
    assert.equal(submitter.calls.length, 0);
  });

  test('expired timestamp is rejected before submission', async () => {
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      expires_at: new Date(Date.now() - 1_000).toISOString(),
    });
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'invalid_expiry');
    assert.equal(submitter.calls.length, 0);
  });

  test('valid request submits and returns a transaction hash', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      expires_at: expiresAt,
    });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.tx_hash, 'a'.repeat(64));
    assert.equal(typeof result.body.audit_id, 'string');
    assert.deepEqual(submitter.calls, [
      { purpose: 'fan', account: ACCOUNT, profileId: null, expiresAtMs: Date.parse(expiresAt) },
    ]);
  });

  test('club_manager request attests a profile', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      purpose: 'club_manager',
      profile_id: 7,
      expires_at: expiresAt,
    });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.deepEqual(submitter.calls, [
      {
        purpose: 'club_manager',
        account: ACCOUNT,
        profileId: 7,
        expiresAtMs: Date.parse(expiresAt),
      },
    ]);
  });

  test('club_manager request requires a profile id', async () => {
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      purpose: 'club_manager',
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    });
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'invalid_profile_id');
    assert.equal(submitter.calls.length, 0);
  });

  test('unknown purpose is rejected', async () => {
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      purpose: 'admin',
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    });
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'invalid_purpose');
    assert.equal(submitter.calls.length, 0);
  });

  test('submitter failure is mapped to record_failed', async () => {
    submitter.failure = new Error('node unavailable');
    const result = await request(baseUrl, 'POST', '/record-fan-verification', {
      account: ACCOUNT,
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    });
    assert.equal(result.status, 502);
    assert.equal((result.body.error as Record<string, unknown>).code, 'record_failed');
  });
});
