import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, test } from 'node:test';

import type { Config } from '../src/config.js';
import { loadConfig } from '../src/config.js';
import { RecorderError } from '../src/errors.js';
import { createApp } from '../src/http-app.js';
import type { RecordParams, RecordResult, Recorder } from '../src/recorder.js';
import { FileRecorder, HttpRecorder } from '../src/recorder.js';
import { VerificationService, accountDid } from '../src/service.js';
import { Store } from '../src/store.js';
import { HttpVerifierClient } from '../src/verifier.js';

const FAN = '2yWkbp92JL9LYVmxgP1QfTDsJs9sMLAWJBYMy8md3SQz5ErzEd';
const OTHER = '3hWv6hv4nrgPTUgjHehCHx6ifXUoCfWZepKuPykXEBmsgjzni4';

interface FakeServer {
  readonly url: string;
  statusCode: number;
  responsePayload: unknown;
  lastRequest: Record<string, unknown> | null;
  requestCount: number;
  close(): Promise<void>;
}

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function fakeServer(): Promise<FakeServer> {
  let statusCode = 200;
  let responsePayload: unknown = {};
  let lastRequest: Record<string, unknown> | null = null;
  let requestCount = 0;

  const server = createServer((req, res) => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      lastRequest = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
      requestCount += 1;
      const body = JSON.stringify(responsePayload);
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Length', Buffer.byteLength(body));
      res.end(body);
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    get url() {
      return `http://127.0.0.1:${port}/v0/verify`;
    },
    get statusCode() {
      return statusCode;
    },
    set statusCode(value: number) {
      statusCode = value;
    },
    get responsePayload() {
      return responsePayload;
    },
    set responsePayload(value: unknown) {
      responsePayload = value;
    },
    get lastRequest() {
      return lastRequest;
    },
    get requestCount() {
      return requestCount;
    },
    close: () => closeServer(server),
  };
}

class FailingRecorder implements Recorder {
  async record(_params: RecordParams): Promise<RecordResult> {
    throw new RecorderError('simulated signer outage');
  }
}

interface HarnessOptions {
  env?: NodeJS.ProcessEnv;
  recorderFactory?: (config: Config, signer: FakeServer) => Recorder;
}

interface Harness {
  config: Config;
  store: Store;
  service: VerificationService;
  fake: FakeServer;
  signer: FakeServer;
  baseUrl: string;
  auditPath: string;
  close(): Promise<void>;
}

const BASE_ENV: NodeJS.ProcessEnv = {
  FAN_VERIFIER_NETWORK: 'testnet',
  FAN_VERIFIER_TIMEOUT_SECONDS: '2',
  FAN_VERIFIER_CHALLENGE_TTL_SECONDS: '300',
  FAN_VERIFIER_VERIFICATION_TTL_DAYS: '30',
  FAN_VERIFIER_MIN_AGE: '18',
  FAN_VERIFIER_RESTRICTED_COUNTRIES: 'KP,IR',
  FAN_VERIFIER_ALLOWED_IDP_INDICES: '0',
  FAN_VERIFIER_ALLOWED_WEB3_ISSUERS: 'did:ccd:testnet:sci:123:0',
  FAN_VERIFIER_MANAGER_STATEMENT_JSON:
    '[{"type":"AttributeInSet","attributeTag":"role","set":["manager"]}]',
  FAN_VERIFIER_RECORDER: 'file',
  FAN_VERIFIER_CORS_ORIGIN: '*',
};

async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  const tmp = mkdtempSync(join(tmpdir(), 'fanver-ts-'));
  const fake = await fakeServer();
  const signer = await fakeServer();
  const config = loadConfig({
    ...BASE_ENV,
    FAN_VERIFIER_URL: fake.url,
    FAN_VERIFIER_DB: join(tmp, 'verifier.sqlite3'),
    FAN_VERIFIER_AUDIT_FILE: join(tmp, 'audit.jsonl'),
    ...options.env,
  });
  const store = new Store(config.dbPath);
  const recorder = options.recorderFactory
    ? options.recorderFactory(config, signer)
    : new FileRecorder(config.auditFile);
  const service = new VerificationService(
    config,
    store,
    new HttpVerifierClient(config.verifierUrl, config.verifierTimeoutMs),
    recorder,
  );
  const app = createApp(service, { corsOrigin: '*' });
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  const { port } = app.address() as AddressInfo;

  return {
    config,
    store,
    service,
    fake,
    signer,
    baseUrl: `http://127.0.0.1:${port}`,
    auditPath: config.auditFile,
    async close() {
      await closeServer(app);
      await fake.close();
      await signer.close();
      store.close();
      rmSync(tmp, { recursive: true, force: true });
    },
  };
}

async function request(
  baseUrl: string,
  method: string,
  path: string,
  payload?: Record<string, unknown>,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const init: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (payload !== undefined) init.body = JSON.stringify(payload);
  const response = await fetch(`${baseUrl}${path}`, init);
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

async function createRequest(
  h: Harness,
  purpose = 'fan',
  profileId: number | null = null,
): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = { account: FAN, purpose };
  if (profileId !== null) payload.profile_id = profileId;
  const { status, body } = await request(h.baseUrl, 'POST', '/v1/verification/requests', payload);
  assert.equal(status, 201, JSON.stringify(body));
  return body;
}

function fakeOk(
  h: Harness,
  challenge: string,
  statement: unknown[],
  options: { issuers?: string[]; holder?: string; status?: number } = {},
): void {
  const holder = options.holder ?? accountDid('testnet', FAN);
  const issuers = options.issuers ?? ['did:ccd:testnet:idp:0'];
  h.fake.statusCode = options.status ?? 200;
  h.fake.responsePayload = {
    request: { challenge, statement },
    timestamp: '2026-01-01T00:00:00Z',
    block: 'block-hash',
    holder,
    verifiableCredential: issuers.map((issuer) => ({
      issuer,
      credentialSubject: { id: holder },
    })),
  };
}

async function verify(
  h: Harness,
  requestId: string,
  presentation: Record<string, unknown> = {
    type: 'VerifiablePresentation',
    holder: accountDid('testnet', FAN),
  },
): Promise<{ status: number; body: Record<string, unknown> }> {
  return request(h.baseUrl, 'POST', `/v1/verification/requests/${requestId}/verify`, {
    presentation,
  });
}

describe('verifier flow', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await createHarness();
  });

  afterEach(async () => {
    await h.close();
  });

  test('happy path records and audits', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[]);
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.status, 'recorded');
    assert.equal(result.body.account, FAN);
    assert.ok(result.body.evidence_hash);
    assert.equal(h.fake.requestCount, 1);
    assert.equal(h.fake.lastRequest?.holder, accountDid('testnet', FAN));

    const lines = readFileSync(h.auditPath, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    assert.equal(lines.length, 1);
    assert.equal(lines[0]?.account, FAN);
    assert.equal(lines[0]?.recorder, 'file');

    const fetched = await request(h.baseUrl, 'GET', `/v1/verification/requests/${created.request_id}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.status, 'recorded');
    assert.equal(fetched.body.evidence_hash, result.body.evidence_hash);
  });

  test('exposes the public verification policy', async () => {
    const result = await request(h.baseUrl, 'GET', '/v1/config');
    assert.equal(result.status, 200);
    assert.equal(result.body.network, 'testnet');
    assert.equal(result.body.min_age, 18);
    assert.deepEqual(result.body.restricted_countries, ['KP', 'IR']);
    assert.deepEqual(result.body.allowed_idp_indices, [0]);
    assert.deepEqual(result.body.allowed_web3_issuers, ['did:ccd:testnet:sci:123:0']);
    assert.equal(result.body.require_account_binding, true);
    assert.equal(result.body.challenge_ttl_seconds, 300);
    assert.equal(result.body.verification_ttl_days, 30);
  });

  test('replay is rejected', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[]);
    assert.equal((await verify(h, created.request_id as string)).status, 200);
    const replay = await verify(h, created.request_id as string);
    assert.equal(replay.status, 409);
    assert.equal((replay.body.error as Record<string, unknown>).code, 'request_already_used');
    assert.equal(h.fake.requestCount, 1);
  });

  test('expired request is rejected', async () => {
    const created = await createRequest(h);
    h.store.forceExpire(created.request_id as string);
    fakeOk(h, created.challenge as string, created.statement as unknown[]);
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 410);
    assert.equal((result.body.error as Record<string, unknown>).code, 'request_expired');
    assert.equal(h.fake.requestCount, 0);
  });

  test('challenge mismatch is rejected', async () => {
    const created = await createRequest(h);
    fakeOk(h, '00'.repeat(32), created.statement as unknown[]);
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'challenge_mismatch');
  });

  test('statement mismatch is rejected', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, [
      { type: 'RevealAttribute', attributeTag: 'firstName' },
    ]);
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'statement_mismatch');
  });

  test('account mismatch is rejected', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[], {
      holder: accountDid('testnet', OTHER),
    });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 403);
    assert.equal((result.body.error as Record<string, unknown>).code, 'account_mismatch');
  });

  test('untrusted IDP is rejected', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[], {
      issuers: ['did:ccd:testnet:idp:9'],
    });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 403);
    assert.equal((result.body.error as Record<string, unknown>).code, 'untrusted_issuer');
  });

  test('verifier rejection is mapped', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[], { status: 400 });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'verifier_rejected');
  });

  test('verifier outage is mapped', async () => {
    const created = await createRequest(h);
    fakeOk(h, created.challenge as string, created.statement as unknown[], { status: 500 });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 502);
    assert.equal((result.body.error as Record<string, unknown>).code, 'verifier_unavailable');
  });

  test('invalid request body is rejected', async () => {
    const result = await request(h.baseUrl, 'POST', '/v1/verification/requests', {});
    assert.equal(result.status, 400);
    assert.equal((result.body.error as Record<string, unknown>).code, 'invalid_account');
  });

  test('missing request is rejected', async () => {
    const result = await verify(h, 'does-not-exist');
    assert.equal(result.status, 404);
    assert.equal((result.body.error as Record<string, unknown>).code, 'request_not_found');
  });

  test('manager flow requires IDP and Web3 issuer', async () => {
    const created = await createRequest(h, 'club_manager', 1);
    fakeOk(h, created.challenge as string, created.statement as unknown[], {
      issuers: ['did:ccd:testnet:idp:0', 'did:ccd:testnet:sci:123:0'],
    });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.purpose, 'club_manager');
    assert.equal(result.body.profile_id, 1);
  });

  test('manager missing identity credential is rejected', async () => {
    const created = await createRequest(h, 'club_manager', 1);
    fakeOk(h, created.challenge as string, created.statement as unknown[], {
      issuers: ['did:ccd:testnet:sci:123:0'],
    });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 403);
    assert.equal(
      (result.body.error as Record<string, unknown>).code,
      'missing_identity_credential',
    );
  });

  test('manager untrusted Web3 issuer is rejected', async () => {
    const created = await createRequest(h, 'club_manager', 1);
    fakeOk(h, created.challenge as string, created.statement as unknown[], {
      issuers: ['did:ccd:testnet:idp:0', 'did:ccd:testnet:sci:999:0'],
    });
    const result = await verify(h, created.request_id as string);
    assert.equal(result.status, 403);
    assert.equal((result.body.error as Record<string, unknown>).code, 'untrusted_issuer');
  });
});

describe('recording adapters', () => {
  test('record failure is mapped and not audited', async () => {
    const h = await createHarness({ recorderFactory: () => new FailingRecorder() });
    try {
      const created = await createRequest(h);
      fakeOk(h, created.challenge as string, created.statement as unknown[]);
      const result = await verify(h, created.request_id as string);
      assert.equal(result.status, 502);
      assert.equal((result.body.error as Record<string, unknown>).code, 'record_failed');
      assert.equal(existsSync(h.auditPath), false);
    } finally {
      await h.close();
    }
  });

  test('http recorder posts to signer', async () => {
    const h = await createHarness({
      recorderFactory: (_config, signer) => new HttpRecorder(signer.url, 'test-token'),
    });
    try {
      h.signer.statusCode = 200;
      h.signer.responsePayload = { tx_hash: 'abc123' };
      const created = await createRequest(h);
      fakeOk(h, created.challenge as string, created.statement as unknown[]);
      const result = await verify(h, created.request_id as string);
      assert.equal(result.status, 200, JSON.stringify(result.body));
      const record = result.body.record as Record<string, unknown>;
      assert.equal(record.recorder, 'http');
      assert.equal(record.tx_hash, 'abc123');
      assert.equal(h.signer.lastRequest?.account, FAN);
      assert.ok(h.signer.lastRequest?.evidence_hash);
    } finally {
      await h.close();
    }
  });

  test('http recorder forwards manager purpose and profile id', async () => {
    const h = await createHarness({
      recorderFactory: (_config, signer) => new HttpRecorder(signer.url, 'test-token'),
    });
    try {
      h.signer.statusCode = 200;
      h.signer.responsePayload = { tx_hash: 'def456' };
      const created = await createRequest(h, 'club_manager', 1);
      fakeOk(h, created.challenge as string, created.statement as unknown[], {
        issuers: ['did:ccd:testnet:idp:0', 'did:ccd:testnet:sci:123:0'],
      });
      const result = await verify(h, created.request_id as string);
      assert.equal(result.status, 200, JSON.stringify(result.body));
      assert.equal(h.signer.lastRequest?.purpose, 'club_manager');
      assert.equal(h.signer.lastRequest?.profile_id, 1);
    } finally {
      await h.close();
    }
  });

  test('manager without allowlist is rejected at request time', async () => {
    const h = await createHarness({
      env: { FAN_VERIFIER_ALLOWED_WEB3_ISSUERS: '' },
    });
    try {
      const result = await request(h.baseUrl, 'POST', '/v1/verification/requests', {
        account: FAN,
        purpose: 'club_manager',
        profile_id: 1,
      });
      assert.equal(result.status, 501);
      assert.equal(
        (result.body.error as Record<string, unknown>).code,
        'web3_issuer_allowlist_not_configured',
      );
    } finally {
      await h.close();
    }
  });
});
