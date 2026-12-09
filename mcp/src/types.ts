export type ServiceType = "ticket" | "membership" | "resale" | "merch";

export interface ServiceRequirements {
  verifiedFan: boolean;
  profileId?: number;
  minTier?: number;
  agentBadge: boolean;
}

export interface FulfillmentPlan {
  contract: string;
  entrypoint: string;
  params: Record<string, unknown>;
  note: string;
}

export interface CatalogService {
  id: string;
  type: ServiceType;
  name: string;
  description: string;
  priceMicroCcd: string;
  asset: "CCD";
  requirements: ServiceRequirements;
  fulfillment: FulfillmentPlan;
}

export interface AccessTokenClaims {
  sub: string;
  purpose: string;
  profile_id: number | null;
  evidence_hash: string | null;
  request_id: string;
  record_id: string | null;
  record_tx: string | null;
  iat: number;
  exp: number;
  jti: string;
}

export interface BadgeVerdict {
  badge: string;
  valid: boolean;
  owner_account: string | null;
  status: string | null;
  network: string | null;
  agent_uri: string | null;
  issues: unknown[];
  checked_at: string;
}

export interface PaymentRequirements {
  scheme: string;
  network: string;
  amount: string;
  asset: string;
  payTo: string;
  resource: string;
  description: string;
  mimeType: string;
  maxTimeoutSeconds: number;
  extra: { feePayer: string };
}

export type OrderStatus = "payment_required" | "paid" | "expired" | "failed";

export interface Order {
  order_id: string;
  status: OrderStatus;
  service_id: string;
  service_name: string;
  service_type: ServiceType;
  fan_account: string;
  quantity: number;
  amount_micro_ccd: string;
  asset: "CCD";
  payment_requirements: PaymentRequirements;
  verification: {
    request_id: string;
    evidence_hash: string | null;
    token_jti: string;
    record_id: string | null;
    record_tx: string | null;
  };
  membership: {
    has_access: boolean;
    contract: string;
    profile_id: number;
    min_tier: number;
    checked_at: string;
  } | null;
  agent: {
    badge: string | null;
    valid: boolean;
    owner_account: string | null;
  };
  fulfillment: FulfillmentPlan;
  created_at: string;
  expires_at: string;
  paid_at: string | null;
  settlement: {
    success: boolean;
    transaction: string | null;
    payer: string | null;
    network: string | null;
    error_reason: string | null;
  } | null;
}

export interface AuditEvent {
  audit_id: string;
  at: string;
  event: string;
  decision: "allow" | "deny" | "pending" | "info";
  actor: {
    fan_account: string | null;
    agent_badge: string | null;
    agent_owner: string | null;
  };
  subject: {
    order_id: string | null;
    service_id: string | null;
    request_id: string | null;
  };
  policy: {
    framework: string;
    automated_decision: boolean;
    human_oversight: boolean;
    data_minimization: boolean;
    purpose: string;
    retention_days: number;
  };
  details: Record<string, unknown>;
}
