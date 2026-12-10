import { randomBytes, timingSafeEqual } from 'node:crypto';

import type { Config, Network } from './config.js';
import {
  ApiError,
  RecorderError,
  VerifierMalformed,
  VerifierRejected,
  VerifierUnavailable,
} from './errors.js';
import type { Purpose, Statement } from './models.js';
import { publicRequest } from './models.js';
import type { Recorder } from './recorder.js';
import type { Store } from './store.js';
import { canonicalJson, isRecord, sha256Hex } from './util.js';
import type { HttpVerifierClient, VerifierResult } from './verifier.js';
import { issuerOf } from './verifier.js';
import { fanStatement, managerStatement } from './statements.js';

const ACCOUNT_RE = /^[1-9A-HJ-NP-Za-km-z]{50}$/;
const ACCOUNT_DID_RE = /^did:ccd(?::(testnet|mainnet))?:acc:[1-9A-HJ-NP-Za-km-z]{50}$/;
const IDP_RE = /^did:ccd(?::(testnet|mainnet))?:idp:(\d+)$/;
const WEB3_RE = /^did:ccd(?::(testnet|mainnet))?:sci:(\d+):(\d+)$/;

export function accountDid(network: Network, account: string): string {
  return `did:ccd:${network}:acc:${account}`;
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

function credentialSubjectIds(credential: Record<string, unknown>): string[] {
  const subject = credential.credentialSubject;
  const subjects = Array.isArray(subject) ? subject : [subject];
  const ids: string[] = [];
  for (const item of subjects) {
    if (!isRecord(item)) continue;
    for (const key of ['id', 'account', 'address']) {
      const value = item[key];
      if (typeof value === 'string') ids.push(value);
    }
  }
  return ids;
}

function isAccountId(value: string): boolean {
  return ACCOUNT_RE.test(value) || ACCOUNT_DID_RE.test(value);
}

export function extractAccountIds(
  presentation: Record<string, unknown>,
  result: VerifierResult,
): Set<string> {
  const verifiedIds = new Set<string>();
  for (const credential of result.credentials) {
    for (const value of credentialSubjectIds(credential)) {
      if (isAccountId(value)) verifiedIds.add(value);
    }
  }
  const holder = result.raw.holder;
  if (typeof holder === 'string' && isAccountId(holder)) verifiedIds.add(holder);
  if (verifiedIds.size > 0) return verifiedIds;

  const presentationIds = new Set<string>();
  for (const key of ['holder', 'account', 'address']) {
    const value = presentation[key];
    if (typeof value === 'string' && isAccountId(value)) presentationIds.add(value);
  }
  return presentationIds;
}

function normalizeWeb3Issuer(value: string, network: Network): string | null {
  const trimmed = value.trim();
  const full = WEB3_RE.exec(trimmed);
  if (full) {
    return `did:ccd:${full[1] ?? 'mainnet'}:sci:${full[2]}:${full[3]}`;
  }
  const sci = /^sci:(\d+):(\d+)$/.exec(trimmed);
  if (sci) return `did:ccd:${network}:sci:${sci[1]}:${sci[2]}`;
  const pair = /^(\d+):(\d+)$/.exec(trimmed);
  if (pair) return `did:ccd:${network}:sci:${pair[1]}:${pair[2]}`;
  return null;
}

export interface CreateRequestInput {
  account: string;
  purpose: string;
  profileId: number | null;
}

export class VerificationService {
  private readonly allowedIdpIndices: Set<number>;
  private readonly allowedWeb3Issuers: Set<string>;

  constructor(
    private readonly config: Config,
    private readonly store: Store,
    private readonly verifier: HttpVerifierClient,
    private readonly recorder: Recorder,
  ) {
    this.allowedIdpIndices = new Set(config.allowedIdpIndices);
    this.allowedWeb3Issuers = new Set(
      config.allowedWeb3Issuers
        .map((value) => normalizeWeb3Issuer(value, config.network))
        .filter((value): value is string => value !== null),
    );
  }

  createRequest(input: CreateRequestInput): Record<string, unknown> {
    const account = input.account.trim();
    if (!ACCOUNT_RE.test(account)) {
      throw new ApiError(400, 'invalid_account', 'account must be a 50-character Concordium address');
    }
    if (input.purpose !== 'fan' && input.purpose !== 'club_manager') {
      throw new ApiError(400, 'invalid_purpose', 'purpose must be fan or club_manager');
    }
    const purpose = input.purpose as Purpose;
    if (purpose === 'club_manager' && input.profileId === null) {
      throw new ApiError(400, 'profile_id_required', 'club_manager requests require profile_id');
    }
    if (purpose === 'club_manager' && this.allowedWeb3Issuers.size === 0) {
      throw new ApiError(
        501,
        'web3_issuer_allowlist_not_configured',
        'Set FAN_VERIFIER_ALLOWED_WEB3_ISSUERS before using club_manager.',
      );
    }
    if (purpose === 'fan' && this.allowedIdpIndices.size === 0) {
      throw new ApiError(
        501,
        'idp_allowlist_not_configured',
        'Set FAN_VERIFIER_ALLOWED_IDP_INDICES before using fan verification.',
      );
    }

    const statement =
      purpose === 'fan'
        ? fanStatementFor(this.config)
        : managerStatementFor(this.config);
    const requestId = randomBytes(16).toString('hex');
    const challenge = randomBytes(32).toString('hex');
    const record = this.store.create({
      requestId,
      account,
      purpose,
      profileId: input.profileId,
      challenge,
      statement,
      ttlSeconds: this.config.challengeTtlSeconds,
    });
    return {
      ...publicRequest(record),
      wallet_request: {
        request_id: requestId,
        challenge,
        statement,
        network: this.config.network,
        expires_at: record.expiresAt,
      },
    };
  }

  getRequest(requestId: string): Record<string, unknown> {
    return { ...publicRequest(this.store.get(requestId)) };
  }

  getPublicConfig(): Record<string, unknown> {
    return {
      network: this.config.network,
      min_age: this.config.minAge,
      restricted_countries: [...this.config.restrictedCountries],
      allowed_idp_indices: [...this.config.allowedIdpIndices],
      allowed_web3_issuers: [...this.allowedWeb3Issuers],
      require_account_binding: this.config.requireAccountBinding,
      challenge_ttl_seconds: this.config.challengeTtlSeconds,
      verification_ttl_days: this.config.verificationTtlDays,
    };
  }

  async verify(requestId: string, presentation: unknown): Promise<Record<string, unknown>> {
    const record = this.store.beginVerification(requestId);
    try {
      if (!isRecord(presentation) || Object.keys(presentation).length === 0) {
        throw new ApiError(
          400,
          'invalid_presentation',
          'presentation must be a non-empty JSON object',
        );
      }

      let result: VerifierResult;
      try {
        result = await this.verifier.verify(presentation);
      } catch (error) {
        if (error instanceof VerifierRejected) {
          throw new ApiError(
            400,
            'verifier_rejected',
            `Concordium verifier rejected the proof (HTTP ${error.status}).`,
          );
        }
        if (error instanceof VerifierUnavailable) {
          throw new ApiError(502, 'verifier_unavailable', error.message);
        }
        if (error instanceof VerifierMalformed) {
          throw new ApiError(502, 'verifier_malformed', error.message);
        }
        throw error;
      }

      if (!safeEqual(result.challenge, record.challenge)) {
        throw new ApiError(
          400,
          'challenge_mismatch',
          'The verified request does not match this challenge.',
        );
      }
      if (canonicalJson(result.statement) !== canonicalJson(record.statement)) {
        throw new ApiError(
          400,
          'statement_mismatch',
          'The verified statement does not match the requested statement.',
        );
      }
      if (result.credentials.length === 0) {
        throw new ApiError(
          400,
          'no_credentials',
          'The presentation contains no verifiable credentials.',
        );
      }

      this.validateIssuers(record.purpose, result);
      if (this.config.requireAccountBinding) {
        const expected = accountDid(this.config.network, record.account);
        const accountIds = extractAccountIds(presentation, result);
        if (!accountIds.has(expected) && !accountIds.has(record.account)) {
          throw new ApiError(
            403,
            'account_mismatch',
            'The proof is not bound to the account that requested verification.',
          );
        }
      }

      const presentationHash = sha256Hex(canonicalJson(presentation));
      const evidenceHash = sha256Hex(
        canonicalJson({
          request_id: record.id,
          challenge: result.challenge,
          statement: result.statement,
          verifier_response: result.raw,
          presentation_hash: presentationHash,
        }),
      );
      const now = Math.floor(Date.now() / 1000);
      const expiresAt = now + this.config.verificationTtlDays * 24 * 60 * 60;

      let recordResult;
      try {
        recordResult = await this.recorder.record({
          requestId: record.id,
          account: record.account,
          purpose: record.purpose,
          profileId: record.profileId,
          verifiedAt: now,
          expiresAt,
          evidenceHash,
          verifierUrl: this.config.verifierUrl,
          challenge: record.challenge,
        });
      } catch (error) {
        if (error instanceof RecorderError) {
          this.store.markRecordFailed(record.id, 'record_failed', error.message);
          throw new ApiError(
            502,
            'record_failed',
            'The proof was valid, but the on-chain record failed.',
          );
        }
        throw error;
      }

      const summary: Record<string, unknown> = {
        challenge: result.challenge,
        statement: result.statement,
        timestamp: result.timestamp,
        block: result.block,
        issuers: result.credentials
          .map(issuerOf)
          .filter((value): value is string => value !== null)
          .sort(),
      };
      const updated = this.store.markRecorded(record.id, {
        presentationHash,
        evidenceHash,
        verifierResponse: summary,
        record: recordResult.record,
      });
      return {
        status: 'recorded',
        request_id: updated.id,
        account: updated.account,
        purpose: updated.purpose,
        profile_id: updated.profileId,
        evidence_hash: updated.evidenceHash,
        record: recordResult.record,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code !== 'record_failed') {
          this.store.markFailed(record.id, error.code, error.message);
        }
        throw error;
      }
      this.store.markFailed(record.id, 'internal_error', 'Internal verification error.');
      throw error;
    }
  }

  private validateIssuers(purpose: Purpose, result: VerifierResult): void {
    let idpOk = false;
    let web3Ok = false;
    for (const credential of result.credentials) {
      const issuer = issuerOf(credential);
      if (issuer === null) continue;
      const idp = IDP_RE.exec(issuer);
      if (idp) {
        const issuerNetwork = idp[1] ?? 'mainnet';
        if (
          issuerNetwork === this.config.network &&
          this.allowedIdpIndices.has(Number.parseInt(idp[2] ?? '', 10))
        ) {
          idpOk = true;
        }
        continue;
      }
      const web3 = WEB3_RE.exec(issuer);
      if (web3) {
        const normalized = `did:ccd:${web3[1] ?? 'mainnet'}:sci:${web3[2]}:${web3[3]}`;
        if (this.allowedWeb3Issuers.has(normalized)) web3Ok = true;
      }
    }

    if (purpose === 'fan' && !idpOk) {
      throw new ApiError(
        403,
        'untrusted_issuer',
        'The proof was not issued by an approved Concordium identity provider.',
      );
    }
    if (purpose === 'club_manager' && !idpOk) {
      throw new ApiError(
        403,
        'missing_identity_credential',
        'The manager proof must also include a Concordium ID credential.',
      );
    }
    if (purpose === 'club_manager' && !web3Ok) {
      throw new ApiError(
        403,
        'untrusted_issuer',
        'The club-manager credential was not issued by an approved Web3 ID issuer.',
      );
    }
  }
}

function fanStatementFor(config: Config): Statement[] {
  return fanStatement(config.minAge, config.restrictedCountries);
}

function managerStatementFor(config: Config): Statement[] {
  return managerStatement(config.managerStatementJson);
}

