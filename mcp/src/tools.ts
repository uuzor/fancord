import { randomUUID } from "node:crypto";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { CATALOG, findService } from "./catalog.js";
import type { McpConfig } from "./config.js";
import { UpstreamError, isRecord } from "./http.js";
import { MembershipClient, MembershipError } from "./membership.js";
import { auditEvent } from "./policy.js";
import { checkAgentBadge } from "./registry.js";
import { Store } from "./store.js";
import {
  TokenError,
  signAccessToken,
  tokenId,
  verifyAccessToken,
} from "./token.js";
import type {
  AccessTokenClaims,
  CatalogService,
  FulfillmentPlan,
  Order,
} from "./types.js";
import {
  createVerificationRequest,
  getVerificationConfig,
  getVerificationRequest,
  verifyPresentation,
} from "./verifier.js";
import { getPaymentRequirements, settlePayment } from "./x402.js";

const ACCOUNT_RE = /^[1-9A-HJ-NP-Za-km-z]{50}$/;

interface ToolContext {
  config: McpConfig;
  store: Store;
  membership: MembershipClient;
}

function textResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function errorResult(error: unknown) {
  if (error instanceof MembershipError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ error: { code: error.code, message: error.message } }, null, 2),
        },
      ],
    };
  }
  if (error instanceof TokenError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ error: { code: error.code, message: error.message } }, null, 2),
        },
      ],
    };
  }
  if (error instanceof UpstreamError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              error: {
                code: error.code,
                message: error.message,
                upstream_status: error.status,
                upstream_body: error.body,
              },
            },
            null,
            2,
          ),
        },
      ],
    };
  }
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(
          {
            error: {
              code: "tool_error",
              message: error instanceof Error ? error.message : String(error),
            },
          },
          null,
          2,
        ),
      },
    ],
  };
}

function fulfillmentFor(
  service: CatalogService,
  orderId: string,
  fanAccount: string,
): FulfillmentPlan {
  const params = { ...service.fulfillment.params };
  if (service.fulfillment.entrypoint === "buyTicketsFor") {
    params.fan = fanAccount;
  }
  if (service.fulfillment.entrypoint === "buyPhysical") {
    params.order_reference = orderId;
  }
  return { ...service.fulfillment, params };
}

function tokenClaims(
  config: McpConfig,
  verification: Record<string, unknown>,
): AccessTokenClaims {
  const account = typeof verification.account === "string" ? verification.account : "";
  if (!ACCOUNT_RE.test(account)) {
    throw new TokenError(
      "Verifier response did not contain a valid fan account.",
      "invalid_verifier_response",
    );
  }
  const requestId =
    typeof verification.request_id === "string" ? verification.request_id : "";
  if (requestId === "") {
    throw new TokenError(
      "Verifier response did not contain a request ID.",
      "invalid_verifier_response",
    );
  }
  const evidenceHash =
    typeof verification.evidence_hash === "string" ? verification.evidence_hash : null;
  if (evidenceHash === null || evidenceHash === "") {
    throw new TokenError(
      "Verifier response did not contain an evidence hash.",
      "invalid_verifier_response",
    );
  }
  const purpose = typeof verification.purpose === "string" ? verification.purpose : "";
  if (purpose !== "fan" && purpose !== "club_manager") {
    throw new TokenError(
      "Verifier response contained an unsupported purpose.",
      "invalid_verifier_response",
    );
  }
  const profileId =
    typeof verification.profile_id === "number" ? verification.profile_id : null;
  const record = isRecord(verification.record) ? verification.record : null;
  const issuedAt = Math.floor(Date.now() / 1000);
  return {
    sub: account,
    purpose,
    profile_id: profileId,
    evidence_hash: evidenceHash,
    request_id: requestId,
    record_id: typeof record?.audit_id === "string" ? record.audit_id : null,
    record_tx: typeof record?.tx_hash === "string" ? record.tx_hash : null,
    iat: issuedAt,
    exp: issuedAt + config.accessTokenTtlSeconds,
    jti: tokenId(requestId, evidenceHash),
  };
}

export function registerTools(server: McpServer, context: ToolContext): void {
  const { config, store, membership } = context;

  server.registerTool(
    "get_catalog",
    {
      title: "Get Encore catalog",
      description:
        "List the ticket, membership, resale, and merch services an agent can purchase, including prices and contract fulfillment plans.",
    },
    async () =>
      textResult({
        network: "Concordium",
        payment: {
          scheme: "exact",
          asset: "CCD",
          facilitator: config.x402Url,
          note: "Call quote_purchase, then purchase_ticket with an x402 payment payload.",
        },
        services: CATALOG,
      }),
  );

  server.registerTool(
    "get_verification_requirements",
    {
      title: "Get fan verification requirements",
      description:
        "Explain what a fan must prove before the platform will issue a purchase access token.",
    },
    async () => {
      try {
        const verifierConfig = await getVerificationConfig(config);
        const minAge =
          typeof verifierConfig.min_age === "number" ? verifierConfig.min_age : null;
        const restrictedCountries = Array.isArray(verifierConfig.restricted_countries)
          ? verifierConfig.restricted_countries
          : [];
        const accountBinding = verifierConfig.require_account_binding === true;
        return textResult({
          purpose: "fan",
          predicates: [
            {
              name: "age",
              description:
                minAge === null ? "Age threshold is configured by the verifier." : `Age is at least ${minAge}.`,
            },
            {
              name: "country",
              description:
                restrictedCountries.length === 0
                  ? "No restricted countries are configured."
                  : "Country of residence is not in the restricted list.",
            },
            {
              name: "accountBound",
              description: accountBinding
                ? "The proof is bound to the fan's Concordium account."
                : "Account binding is disabled.",
            },
          ],
          min_age: minAge,
          restricted_countries: restrictedCountries,
          account_binding: accountBinding,
          allowed_idp_indices: verifierConfig.allowed_idp_indices ?? [],
          flow: [
            "Call start_verification with the fan account.",
            "Have the fan's wallet sign the returned challenge and statement.",
            "Call complete_verification with the presentation.",
            "Use the returned access_token in quote_purchase.",
          ],
          verifier: config.verifierUrl,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "start_verification",
    {
      title: "Start fan verification",
      description:
        "Create a Concordium Web3 ID verification request for a fan account. Returns the challenge and statement the wallet must satisfy.",
      inputSchema: {
        account: z.string().describe("Concordium account address of the fan."),
        purpose: z.enum(["fan", "club_manager"]).optional(),
        profile_id: z.number().int().nonnegative().optional(),
      },
    },
    async ({ account, purpose, profile_id }) => {
      try {
        const result = await createVerificationRequest(config, {
          account,
          purpose,
          profileId: profile_id ?? null,
        });
        const requestId = typeof result.request_id === "string" ? result.request_id : null;
        store.appendAudit(
          auditEvent(config, {
            event: "verification_started",
            decision: "pending",
            fanAccount: account,
            requestId,
            details: { purpose: purpose ?? "fan", profile_id: profile_id ?? null },
          }),
        );
        return textResult(result);
      } catch (error) {
        store.appendAudit(
          auditEvent(config, {
            event: "verification_start_failed",
            decision: "deny",
            fanAccount: account,
            details: { error: error instanceof Error ? error.message : String(error) },
          }),
        );
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "complete_verification",
    {
      title: "Complete fan verification",
      description:
        "Submit the wallet presentation to the verifier. On success, returns a short-lived platform access token bound to the fan account.",
      inputSchema: {
        request_id: z.string().describe("Verification request ID from start_verification."),
        presentation: z.record(z.unknown()).describe("Wallet presentation JSON."),
      },
    },
    async ({ request_id, presentation }) => {
      try {
        let result: Record<string, unknown>;
        let recovered = false;
        try {
          result = await verifyPresentation(config, request_id, presentation);
        } catch (error) {
          if (error instanceof UpstreamError && error.code === "request_already_used") {
            const existing = await getVerificationRequest(config, request_id);
            if (existing.status !== "recorded") throw error;
            result = existing;
            recovered = true;
          } else {
            throw error;
          }
        }

        const recorded = result.status === "recorded";
        let accessToken: string | null = null;
        let expiresAt: string | null = null;
        let claims: AccessTokenClaims | null = null;
        let record: Record<string, unknown> | null = isRecord(result.record)
          ? result.record
          : null;

        if (recorded) {
          const request = await getVerificationRequest(config, request_id);
          if (request.status !== "recorded") {
            throw new UpstreamError(
              "Verifier did not persist the verification record.",
              502,
              "verifier_mismatch",
            );
          }
          if (
            request.account !== result.account ||
            request.purpose !== result.purpose ||
            request.profile_id !== result.profile_id ||
            request.evidence_hash !== result.evidence_hash
          ) {
            throw new UpstreamError(
              "Verifier returned a result for a different request.",
              502,
              "verifier_mismatch",
            );
          }
          record = isRecord(request.record) ? request.record : record;
          claims = tokenClaims(config, { ...result, record });
          accessToken = signAccessToken(claims, config.accessTokenSecret);
          expiresAt = new Date(claims.exp * 1000).toISOString();
        }

        store.appendAudit(
          auditEvent(config, {
            event: recorded ? "verification_completed" : "verification_rejected",
            decision: recorded ? "allow" : "deny",
            fanAccount: typeof result.account === "string" ? result.account : null,
            requestId: request_id,
            details: {
              status: result.status,
              evidence_hash: result.evidence_hash ?? null,
              token_jti: claims?.jti ?? null,
              recovered,
              record,
            },
          }),
        );
        return textResult({
          ...result,
          access_token: accessToken,
          access_token_expires_at: expiresAt,
        });
      } catch (error) {
        store.appendAudit(
          auditEvent(config, {
            event: "verification_failed",
            decision: "deny",
            requestId: request_id,
            details: { error: error instanceof Error ? error.message : String(error) },
          }),
        );
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "check_agent_badge",
    {
      title: "Check a Concordium agent badge",
      description:
        "Resolve a CIS-8004 agent badge through Concordium's Agent Registry and return the owner, status, and validity checks.",
      inputSchema: {
        badge: z.string().describe("Agent badge token address, for example Mf22soLh1NuZYFgBK8iSs."),
      },
    },
    async ({ badge }) => {
      try {
        const verdict = await checkAgentBadge(config, badge);
        store.appendAudit(
          auditEvent(config, {
            event: "agent_badge_checked",
            decision: verdict.valid ? "allow" : "deny",
            agentBadge: badge,
            agentOwner: verdict.owner_account,
            details: {
              status: verdict.status,
              network: verdict.network,
              issues: verdict.issues,
            },
          }),
        );
        return textResult(verdict);
      } catch (error) {
        store.appendAudit(
          auditEvent(config, {
            event: "agent_badge_check_failed",
            decision: "deny",
            agentBadge: badge,
            details: { error: error instanceof Error ? error.message : String(error) },
          }),
        );
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "quote_purchase",
    {
      title: "Quote a purchase",
      description:
        "Verify the fan access token, agent badge, and membership tier, create an order, and return the x402 payment requirements.",
      inputSchema: {
        service_id: z.string().describe("Service ID from get_catalog."),
        fan_account: z.string().describe("Concordium account address of the fan."),
        access_token: z.string().describe("Access token from complete_verification."),
        agent_badge: z.string().optional().describe("CIS-8004 agent badge. Required by the current catalog."),
      },
    },
    async ({ service_id, fan_account, access_token, agent_badge }) => {
      try {
        const service = findService(service_id);
        if (service === undefined) {
          throw new Error(`Unknown service_id ${service_id}.`);
        }

        const claims = verifyAccessToken(access_token, config.accessTokenSecret);
        if (claims.sub !== fan_account) {
          throw new TokenError(
            "The access token is bound to a different fan account.",
            "account_mismatch",
          );
        }
        if (claims.purpose !== "fan") {
          throw new TokenError(
            "Purchases require a fan verification token.",
            "wrong_purpose",
          );
        }

        let membershipCheck: Awaited<ReturnType<MembershipClient["hasAccess"]>> | null = null;
        if (service.requirements.minTier !== undefined && service.requirements.minTier > 0) {
          const profileId = service.requirements.profileId;
          if (profileId === undefined) {
            throw new MembershipError(
              `Service ${service.id} requires membership but has no profile ID.`,
              "membership_profile_missing",
            );
          }
          membershipCheck = await membership.hasAccess(
            fan_account,
            profileId,
            service.requirements.minTier,
          );
          if (!membershipCheck.has_access) {
            throw new TokenError(
              `Fan ${fan_account} does not hold tier ${service.requirements.minTier} for profile ${profileId}.`,
              "membership_required",
            );
          }
        }

        let badgeValid = false;
        let badgeOwner: string | null = null;
        if (agent_badge !== undefined) {
          const verdict = await checkAgentBadge(config, agent_badge);
          badgeValid = verdict.valid;
          badgeOwner = verdict.owner_account;
          if (!verdict.valid) {
            throw new TokenError(
              `Agent badge ${agent_badge} is not valid.`,
              "agent_badge_invalid",
            );
          }
        }
        if (service.requirements.agentBadge && !badgeValid) {
          throw new TokenError(
            `Service ${service.id} requires a valid agent badge.`,
            "agent_badge_required",
          );
        }

        const requirements = await getPaymentRequirements(config);
        if (requirements.amount !== service.priceMicroCcd) {
          throw new TokenError(
            `x402 amount ${requirements.amount} does not match catalog price ${service.priceMicroCcd}.`,
            "price_mismatch",
          );
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + config.orderTtlSeconds * 1000);
        const orderId = `ord_${randomUUID()}`;
        const order: Order = {
          order_id: orderId,
          status: "payment_required",
          service_id: service.id,
          service_name: service.name,
          service_type: service.type,
          fan_account,
          quantity: 1,
          amount_micro_ccd: service.priceMicroCcd,
          asset: "CCD",
          payment_requirements: requirements,
          verification: {
            request_id: claims.request_id,
            evidence_hash: claims.evidence_hash,
            token_jti: claims.jti,
            record_id: claims.record_id,
            record_tx: claims.record_tx,
          },
          membership: membershipCheck,
          agent: {
            badge: agent_badge ?? null,
            valid: badgeValid,
            owner_account: badgeOwner,
          },
          fulfillment: fulfillmentFor(service, orderId, fan_account),
          created_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
          paid_at: null,
          settlement: null,
        };
        store.createOrder(order);
        const audit = auditEvent(config, {
          event: "order_quoted",
          decision: "allow",
          fanAccount: fan_account,
          agentBadge: agent_badge ?? null,
          agentOwner: badgeOwner,
          orderId,
          serviceId: service.id,
          requestId: claims.request_id,
          details: {
            amount_micro_ccd: service.priceMicroCcd,
            token_jti: claims.jti,
            record_id: claims.record_id,
            record_tx: claims.record_tx,
            membership: membershipCheck,
            payment_requirements: requirements,
          },
        });
        store.appendAudit(audit);
        return textResult({
          order,
          audit_id: audit.audit_id,
          next: {
            tool: "purchase_ticket",
            note: "Sign the x402 payment requirement and pass the payload to purchase_ticket.",
          },
        });
      } catch (error) {
        store.appendAudit(
          auditEvent(config, {
            event: "order_quote_denied",
            decision: "deny",
            fanAccount: fan_account,
            agentBadge: agent_badge ?? null,
            serviceId: service_id,
            details: { error: error instanceof Error ? error.message : String(error) },
          }),
        );
        return errorResult(error);
      }
    },
  );

  const purchase = async (
    order_id: string,
    payment_payload: Record<string, unknown>,
    expectedType: "ticket" | "membership" | "resale" | "merch" | null,
  ) => {
    const order = store.getOrder(order_id);
    if (order === undefined) {
      return errorResult(new Error(`Unknown order ${order_id}.`));
    }
    if (expectedType !== null && order.service_type !== expectedType) {
      return errorResult(
        new Error(`Order ${order_id} is a ${order.service_type}, not a ${expectedType}.`),
      );
    }
    if (order.status === "paid") {
      return textResult({ order, idempotent: true });
    }
    if (payment_payload.orderId !== order_id && payment_payload.order_id !== order_id) {
      return errorResult(
        new TokenError(
          "The x402 payment payload is not bound to this order.",
          "order_mismatch",
        ),
      );
    }
    if (order.status === "expired" || Date.now() > Date.parse(order.expires_at)) {
      store.updateOrder(order_id, { status: "expired" });
      store.appendAudit(
        auditEvent(config, {
          event: "order_expired",
          decision: "deny",
          fanAccount: order.fan_account,
          agentBadge: order.agent.badge,
          agentOwner: order.agent.owner_account,
          orderId: order.order_id,
          serviceId: order.service_id,
          requestId: order.verification.request_id,
        }),
      );
      return errorResult(new Error(`Order ${order_id} has expired.`));
    }

    const settlement = await settlePayment(config, payment_payload);
    if (!settlement.success) {
      store.updateOrder(order_id, { settlement });
      const audit = auditEvent(config, {
        event: "payment_failed",
        decision: "deny",
        fanAccount: order.fan_account,
        agentBadge: order.agent.badge,
        agentOwner: order.agent.owner_account,
        orderId: order.order_id,
        serviceId: order.service_id,
        requestId: order.verification.request_id,
        details: { settlement },
      });
      store.appendAudit(audit);
      return errorResult(
        new UpstreamError(
          settlement.error_reason ?? "x402 settlement failed.",
          402,
          "settlement_failed",
          settlement,
        ),
      );
    }

    const paid = store.updateOrder(order_id, {
      status: "paid",
      paid_at: new Date().toISOString(),
      settlement,
    });
    const audit = auditEvent(config, {
      event: "order_paid",
      decision: "allow",
      fanAccount: paid.fan_account,
      agentBadge: paid.agent.badge,
      agentOwner: paid.agent.owner_account,
      orderId: paid.order_id,
      serviceId: paid.service_id,
      requestId: paid.verification.request_id,
      details: {
        transaction: settlement.transaction,
        network: settlement.network,
        payer: settlement.payer,
        amount_micro_ccd: paid.amount_micro_ccd,
        fulfillment: paid.fulfillment,
      },
    });
    store.appendAudit(audit);
    return textResult({
      order: paid,
      audit_id: audit.audit_id,
      fulfillment: {
        status: "ready_for_contract_call",
        ...paid.fulfillment,
        note: `${paid.fulfillment.note} Submit from the platform signer; the x402 payment is already final.`,
      },
    });
  };

  server.registerTool(
    "purchase_ticket",
    {
      title: "Purchase a ticket or merch item",
      description:
        "Settle an x402 payment for an order and return the paid order plus the contract fulfillment plan.",
      inputSchema: {
        order_id: z.string().describe("Order ID from quote_purchase."),
        payment_payload: z.record(z.unknown()).describe("x402 payment payload."),
      },
    },
    async ({ order_id, payment_payload }) =>
      purchase(order_id, payment_payload, null),
  );

  server.registerTool(
    "subscribe_membership",
    {
      title: "Purchase a membership",
      description:
        "Settle an x402 payment for a membership order and return the subscription fulfillment plan.",
      inputSchema: {
        order_id: z.string().describe("Order ID from quote_purchase."),
        payment_payload: z.record(z.unknown()).describe("x402 payment payload."),
      },
    },
    async ({ order_id, payment_payload }) =>
      purchase(order_id, payment_payload, "membership"),
  );

  server.registerTool(
    "get_order",
    {
      title: "Get an order",
      description: "Read an order, its payment requirements, settlement, and fulfillment plan.",
      inputSchema: {
        order_id: z.string().describe("Order ID."),
      },
    },
    async ({ order_id }) => {
      const order = store.getOrder(order_id);
      return order === undefined
        ? errorResult(new Error(`Unknown order ${order_id}.`))
        : textResult(order);
    },
  );

  server.registerTool(
    "get_payment_requirements",
    {
      title: "Get x402 payment requirements",
      description:
        "Read the current exact-scheme CCD payment requirement from the x402 facilitator.",
    },
    async () => {
      try {
        return textResult(await getPaymentRequirements(config));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_audit_record",
    {
      title: "Get the accountability record",
      description:
        "Read the EU AI Act Article 12 style audit events for an order, verification request, or audit ID.",
      inputSchema: {
        audit_id: z.string().optional(),
        order_id: z.string().optional(),
        request_id: z.string().optional(),
      },
    },
    async ({ audit_id, order_id, request_id }) => {
      const events = store.findAudit({ audit_id, order_id, request_id });
      return textResult({
        policy: {
          framework: "EU AI Act Article 12 + GDPR Article 30",
          retention_days: config.policyRetentionDays,
          automated_decision: true,
          data_minimization: true,
        },
        count: events.length,
        events,
      });
    },
  );
}
