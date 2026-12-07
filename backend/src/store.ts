import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { ApiError } from './errors.js';
import type { Purpose, RequestStatus, Statement, VerificationRequest } from './models.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS verification_requests (
  id TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  purpose TEXT NOT NULL,
  profile_id INTEGER,
  challenge TEXT NOT NULL UNIQUE,
  statement_json TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  presentation_hash TEXT,
  evidence_hash TEXT,
  verifier_response_json TEXT,
  record_json TEXT,
  error_code TEXT,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS idx_verification_requests_status
  ON verification_requests(status, expires_at);
`;

interface Row {
  id: string;
  account: string;
  purpose: string;
  profile_id: number | null;
  challenge: string;
  statement_json: string;
  status: string;
  created_at: number;
  expires_at: number;
  used_at: number | null;
  presentation_hash: string | null;
  evidence_hash: string | null;
  verifier_response_json: string | null;
  record_json: string | null;
  error_code: string | null;
  error_message: string | null;
}

function rowToRequest(row: Row): VerificationRequest {
  return {
    id: row.id,
    account: row.account,
    purpose: row.purpose as Purpose,
    profileId: row.profile_id,
    challenge: row.challenge,
    statement: JSON.parse(row.statement_json) as Statement[],
    status: row.status as RequestStatus,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    presentationHash: row.presentation_hash,
    evidenceHash: row.evidence_hash,
    verifierResponse: row.verifier_response_json
      ? (JSON.parse(row.verifier_response_json) as Record<string, unknown>)
      : null,
    record: row.record_json ? (JSON.parse(row.record_json) as Record<string, unknown>) : null,
    errorCode: row.error_code,
    errorMessage: row.error_message,
  };
}

export interface CreateRequestParams {
  requestId: string;
  account: string;
  purpose: Purpose;
  profileId: number | null;
  challenge: string;
  statement: Statement[];
  now?: number;
  ttlSeconds: number;
}

export class Store {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') {
      mkdirSync(dirname(path), { recursive: true });
    }
    this.db = new DatabaseSync(path);
    if (path !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL');
    }
    this.db.exec(SCHEMA);
  }

  close(): void {
    this.db.close();
  }

  create(params: CreateRequestParams): VerificationRequest {
    const now = params.now ?? Math.floor(Date.now() / 1000);
    const expiresAt = now + params.ttlSeconds;
    this.db
      .prepare(
        `INSERT INTO verification_requests
          (id, account, purpose, profile_id, challenge, statement_json, status, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
      .run(
        params.requestId,
        params.account,
        params.purpose,
        params.profileId,
        params.challenge,
        JSON.stringify(params.statement),
        now,
        expiresAt,
      );
    return this.get(params.requestId, now);
  }

  get(requestId: string, now = Math.floor(Date.now() / 1000)): VerificationRequest {
    let row = this.db
      .prepare('SELECT * FROM verification_requests WHERE id = ?')
      .get(requestId) as Row | undefined;
    if (row === undefined) {
      throw new ApiError(404, 'request_not_found', 'Verification request not found.');
    }
    if (row.status === 'pending' && row.expires_at <= now) {
      this.db
        .prepare("UPDATE verification_requests SET status = 'expired' WHERE id = ?")
        .run(requestId);
      row = this.db
        .prepare('SELECT * FROM verification_requests WHERE id = ?')
        .get(requestId) as Row | undefined;
    }
    if (row === undefined) {
      throw new ApiError(404, 'request_not_found', 'Verification request not found.');
    }
    return rowToRequest(row);
  }

  beginVerification(
    requestId: string,
    now = Math.floor(Date.now() / 1000),
  ): VerificationRequest {
    const row = this.db
      .prepare('SELECT * FROM verification_requests WHERE id = ?')
      .get(requestId) as Row | undefined;
    if (row === undefined) {
      throw new ApiError(404, 'request_not_found', 'Verification request not found.');
    }
    if (row.status === 'recorded') {
      throw new ApiError(409, 'request_already_used', 'This proof was already recorded.');
    }
    if (row.status === 'verifying') {
      throw new ApiError(409, 'request_in_progress', 'This proof is already being verified.');
    }
    if (row.status === 'failed') {
      throw new ApiError(409, 'request_failed', 'This verification request already failed.');
    }
    if (row.status === 'record_failed') {
      throw new ApiError(
        409,
        'request_record_failed',
        'This proof was verified but the on-chain record failed; create a new request.',
      );
    }
    if (row.status === 'expired' || row.expires_at <= now) {
      this.db
        .prepare("UPDATE verification_requests SET status = 'expired' WHERE id = ?")
        .run(requestId);
      throw new ApiError(410, 'request_expired', 'This proof request has expired.');
    }
    this.db
      .prepare("UPDATE verification_requests SET status = 'verifying' WHERE id = ?")
      .run(requestId);
    return this.get(requestId, now);
  }

  markFailed(requestId: string, code: string, message: string): void {
    this.db
      .prepare(
        `UPDATE verification_requests
         SET status = 'failed', error_code = ?, error_message = ?
         WHERE id = ?`,
      )
      .run(code, message, requestId);
  }

  markRecordFailed(requestId: string, code: string, message: string): void {
    this.db
      .prepare(
        `UPDATE verification_requests
         SET status = 'record_failed', error_code = ?, error_message = ?
         WHERE id = ?`,
      )
      .run(code, message, requestId);
  }

  markRecorded(
    requestId: string,
    params: {
      presentationHash: string;
      evidenceHash: string;
      verifierResponse: Record<string, unknown>;
      record: Record<string, unknown>;
      now?: number;
    },
  ): VerificationRequest {
    const now = params.now ?? Math.floor(Date.now() / 1000);
    this.db
      .prepare(
        `UPDATE verification_requests
         SET status = 'recorded', used_at = ?, presentation_hash = ?,
             evidence_hash = ?, verifier_response_json = ?, record_json = ?
         WHERE id = ?`,
      )
      .run(
        now,
        params.presentationHash,
        params.evidenceHash,
        JSON.stringify(params.verifierResponse),
        JSON.stringify(params.record),
        requestId,
      );
    return this.get(requestId, now);
  }

  /** Test helper; never exposed over HTTP. */
  forceExpire(requestId: string, expiresAt = 0): void {
    this.db
      .prepare('UPDATE verification_requests SET expires_at = ? WHERE id = ?')
      .run(expiresAt, requestId);
  }
}
