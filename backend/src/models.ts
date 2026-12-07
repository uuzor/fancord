export type Purpose = 'fan' | 'club_manager';
export type RequestStatus =
  | 'pending'
  | 'verifying'
  | 'recorded'
  | 'failed'
  | 'record_failed'
  | 'expired';

export type Statement = Record<string, unknown>;

export interface VerificationRequest {
  id: string;
  account: string;
  purpose: Purpose;
  profileId: number | null;
  challenge: string;
  statement: Statement[];
  status: RequestStatus;
  createdAt: number;
  expiresAt: number;
  usedAt: number | null;
  presentationHash: string | null;
  evidenceHash: string | null;
  verifierResponse: Record<string, unknown> | null;
  record: Record<string, unknown> | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface PublicRequest {
  request_id: string;
  account: string;
  purpose: Purpose;
  profile_id: number | null;
  status: RequestStatus;
  created_at: number;
  expires_at: number;
  used_at: number | null;
  evidence_hash: string | null;
  error: { code: string; message: string } | null;
  challenge?: string;
  statement?: Statement[];
  record?: Record<string, unknown>;
}

export function publicRequest(
  record: VerificationRequest,
  includeStatement = true,
): PublicRequest {
  const body: PublicRequest = {
    request_id: record.id,
    account: record.account,
    purpose: record.purpose,
    profile_id: record.profileId,
    status: record.status,
    created_at: record.createdAt,
    expires_at: record.expiresAt,
    used_at: record.usedAt,
    evidence_hash: record.evidenceHash,
    error: record.errorCode
      ? { code: record.errorCode, message: record.errorMessage ?? '' }
      : null,
  };
  if (includeStatement) {
    body.challenge = record.challenge;
    body.statement = record.statement;
  }
  if (record.record !== null) {
    body.record = record.record;
  }
  return body;
}
