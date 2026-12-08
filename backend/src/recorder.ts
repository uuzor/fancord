import { execFile } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

import { RecorderError } from './errors.js';
import type { Purpose } from './models.js';
import { auditId, isoUtc } from './util.js';

const execFileAsync = promisify(execFile);

export interface RecordParams {
  requestId: string;
  account: string;
  purpose: Purpose;
  profileId: number | null;
  verifiedAt: number;
  expiresAt: number;
  evidenceHash: string;
  verifierUrl: string;
  challenge: string;
}

export interface RecordResult {
  auditId: string;
  txHash: string | null;
  record: Record<string, unknown>;
}

export interface Recorder {
  record(params: RecordParams): Promise<RecordResult>;
}

export class FileRecorder implements Recorder {
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
    mkdirSync(dirname(path), { recursive: true });
  }

  async record(params: RecordParams): Promise<RecordResult> {
    const id = auditId(params.requestId, params.evidenceHash);
    const record: Record<string, unknown> = {
      audit_id: id,
      request_id: params.requestId,
      account: params.account,
      purpose: params.purpose,
      profile_id: params.profileId,
      verified_at: isoUtc(params.verifiedAt),
      expires_at: isoUtc(params.expiresAt),
      evidence_hash: params.evidenceHash,
      verifier_url: params.verifierUrl,
      challenge: params.challenge,
      recorder: 'file',
    };
    try {
      appendFileSync(this.path, `${JSON.stringify(record)}\n`, 'utf8');
    } catch (error) {
      throw new RecorderError(`could not write audit record: ${String(error)}`);
    }
    return { auditId: id, txHash: `file:${id}`, record };
  }
}

export class HttpRecorder implements Recorder {
  private readonly url: string;
  private readonly token: string | null;
  private readonly timeoutMs: number;

  constructor(url: string, token: string | null = null, timeoutMs = 15_000) {
    this.url = url;
    this.token = token;
    this.timeoutMs = timeoutMs;
  }

  async record(params: RecordParams): Promise<RecordResult> {
    const payload: Record<string, unknown> = {
      request_id: params.requestId,
      account: params.account,
      purpose: params.purpose,
      profile_id: params.profileId,
      verified_at: isoUtc(params.verifiedAt),
      expires_at: isoUtc(params.expiresAt),
      evidence_hash: params.evidenceHash,
      verifier_url: params.verifierUrl,
      challenge: params.challenge,
    };
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (this.token !== null) headers.Authorization = `Bearer ${this.token}`;

    let response: Response;
    try {
      response = await fetch(this.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new RecorderError(`signer unavailable: ${String(error)}`);
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new RecorderError(`signer returned HTTP ${response.status}: ${detail}`);
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch (error) {
      throw new RecorderError('signer response is not JSON');
    }
    if (typeof result !== 'object' || result === null || Array.isArray(result)) {
      throw new RecorderError('signer response must be a JSON object');
    }
    const body = result as Record<string, unknown>;
    const txHash =
      typeof body.tx_hash === 'string'
        ? body.tx_hash
        : typeof body.transaction_hash === 'string'
          ? body.transaction_hash
          : null;
    const id =
      typeof body.audit_id === 'string'
        ? body.audit_id
        : (txHash ?? auditId(params.requestId, params.evidenceHash));

    return {
      auditId: id,
      txHash,
      record: {
        ...payload,
        recorder: 'http',
        audit_id: id,
        tx_hash: txHash,
      },
    };
  }
}

export interface ConcordiumClientOptions {
  registryContract: string;
  sender: string;
  clientBin?: string;
  grpcHost?: string | null;
  grpcPort?: number | null;
  energy?: number;
  timeoutMs?: number;
}

export class ConcordiumClientRecorder implements Recorder {
  private readonly registryContract: string;
  private readonly sender: string;
  private readonly clientBin: string;
  private readonly grpcHost: string | null;
  private readonly grpcPort: number | null;
  private readonly energy: number;
  private readonly timeoutMs: number;

  constructor(options: ConcordiumClientOptions) {
    if (!options.registryContract) {
      throw new Error('registryContract is required for the concordium-client recorder');
    }
    if (!options.sender) {
      throw new Error('sender is required for the concordium-client recorder');
    }
    this.registryContract = options.registryContract;
    this.sender = options.sender;
    this.clientBin = options.clientBin ?? 'concordium-client';
    this.grpcHost = options.grpcHost ?? null;
    this.grpcPort = options.grpcPort ?? null;
    this.energy = options.energy ?? 10_000;
    this.timeoutMs = options.timeoutMs ?? 90_000;
  }

  async record(params: RecordParams): Promise<RecordResult> {
    const manager = params.purpose === 'club_manager';
    if (manager && params.profileId === null) {
      throw new RecorderError('profile_id is required for a club_manager attestation');
    }
    const directory = mkdtempSync(join(tmpdir(), 'fan-verification-'));
    const parameterPath = join(directory, 'parameter.json');
    const parameter = manager
      ? { profile_id: params.profileId, expires_at: { Some: [isoUtc(params.expiresAt)] } }
      : { fan: params.account, expires_at: isoUtc(params.expiresAt) };
    writeFileSync(parameterPath, JSON.stringify(parameter), 'utf8');

    const args = [
      'contract',
      'update',
      this.registryContract,
      '--entrypoint',
      manager ? 'attestProfile' : 'recordFanVerification',
      '--parameter-json',
      parameterPath,
      '--sender',
      this.sender,
      '--energy',
      String(this.energy),
    ];
    if (this.grpcHost !== null) args.push('--grpc-host', this.grpcHost);
    if (this.grpcPort !== null) args.push('--grpc-port', String(this.grpcPort));

    let stdout = '';
    let stderr = '';
    try {
      const result = await execFileAsync(this.clientBin, args, {
        timeout: this.timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
      });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch (error) {
      const detail =
        typeof error === 'object' && error !== null
          ? `${String((error as { stdout?: unknown }).stdout ?? '')}${String((error as { stderr?: unknown }).stderr ?? '')}`
          : String(error);
      throw new RecorderError(`could not run ${this.clientBin}: ${detail.slice(-2000)}`);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }

    const output = `${stdout}${stderr}`;
    const match = output.match(/\b[0-9a-fA-F]{64}\b/);
    const txHash = match?.[0] ?? null;
    const id = txHash ?? auditId(params.requestId, params.evidenceHash);
    return {
      auditId: id,
      txHash,
      record: {
        audit_id: id,
        request_id: params.requestId,
        account: params.account,
        purpose: params.purpose,
        profile_id: params.profileId,
        verified_at: isoUtc(params.verifiedAt),
        expires_at: isoUtc(params.expiresAt),
        evidence_hash: params.evidenceHash,
        verifier_url: params.verifierUrl,
        challenge: params.challenge,
        recorder: 'concordium-client',
        tx_hash: txHash,
        client_output_tail: output.slice(-1000),
      },
    };
  }
}
