import {
  VerifierMalformed,
  VerifierRejected,
  VerifierUnavailable,
} from './errors.js';
import type { Statement } from './models.js';
import { isRecord } from './util.js';

export interface VerifierResult {
  raw: Record<string, unknown>;
  challenge: string;
  statement: Statement[];
  credentials: Record<string, unknown>[];
  timestamp: string | null;
  block: string | null;
}

export function credentialList(payload: Record<string, unknown>): Record<string, unknown>[] {
  const value = payload.verifiableCredential;
  if (isRecord(value)) return [value];
  if (Array.isArray(value)) return value.filter(isRecord);
  return [];
}

export function issuerOf(credential: Record<string, unknown>): string | null {
  const issuer = credential.issuer;
  if (typeof issuer === 'string') return issuer;
  if (isRecord(issuer) && typeof issuer.id === 'string') return issuer.id;
  return null;
}

export class HttpVerifierClient {
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(url: string, timeoutMs = 10_000) {
    this.url = url;
    this.timeoutMs = timeoutMs;
  }

  async verify(presentation: unknown): Promise<VerifierResult> {
    let response: Response;
    try {
      response = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(presentation),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new VerifierUnavailable(String(error));
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      if (response.status >= 400 && response.status < 500) {
        throw new VerifierRejected(response.status, body);
      }
      throw new VerifierUnavailable(`verifier returned HTTP ${response.status}`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      throw new VerifierMalformed('verifier response is not JSON');
    }
    if (!isRecord(payload)) {
      throw new VerifierMalformed('verifier response must be a JSON object');
    }

    const requestObj = isRecord(payload.request) ? payload.request : payload;
    const challenge = requestObj.challenge;
    const statement = requestObj.statement;
    if (typeof challenge !== 'string' || challenge.length === 0) {
      throw new VerifierMalformed('verifier response is missing request.challenge');
    }
    if (!Array.isArray(statement) || statement.length === 0) {
      throw new VerifierMalformed('verifier response is missing request.statement');
    }

    let credentials = credentialList(payload);
    if (credentials.length === 0 && isRecord(presentation)) {
      credentials = credentialList(presentation);
    }

    return {
      raw: payload,
      challenge,
      statement: statement as Statement[],
      credentials,
      timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : null,
      block: typeof payload.block === 'string' ? payload.block : null,
    };
  }
}
