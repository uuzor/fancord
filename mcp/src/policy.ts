import { randomUUID } from "node:crypto";

import type { McpConfig } from "./config.js";
import type { AuditEvent } from "./types.js";

export type AuditDecision = AuditEvent["decision"];

export interface AuditInput {
  event: string;
  decision: AuditDecision;
  fanAccount?: string | null;
  agentBadge?: string | null;
  agentOwner?: string | null;
  orderId?: string | null;
  serviceId?: string | null;
  requestId?: string | null;
  details?: Record<string, unknown>;
}

export function auditEvent(config: McpConfig, input: AuditInput): AuditEvent {
  return {
    audit_id: randomUUID(),
    at: new Date().toISOString(),
    event: input.event,
    decision: input.decision,
    actor: {
      fan_account: input.fanAccount ?? null,
      agent_badge: input.agentBadge ?? null,
      agent_owner: input.agentOwner ?? null,
    },
    subject: {
      order_id: input.orderId ?? null,
      service_id: input.serviceId ?? null,
      request_id: input.requestId ?? null,
    },
    policy: {
      framework: "EU AI Act Article 12 + GDPR Article 30",
      automated_decision: true,
      human_oversight: false,
      data_minimization: true,
      purpose: "fan-commerce",
      retention_days: config.policyRetentionDays,
    },
    details: input.details ?? {},
  };
}
