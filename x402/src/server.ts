import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

import { authenticate, type AccessTokenOptions } from "./access.js";
import type { Facilitator } from "./facilitator.js";
import { decodePaymentHeader } from "./payment.js";
import { buildPaymentRequired } from "./requirements.js";
import type { PaymentPayload, PaymentRequirements, SettlementResponse } from "./types.js";
import { X402Error } from "./types.js";

export interface X402ServerOptions {
  facilitator: Facilitator;
  requirements: PaymentRequirements;
  resourcePath: string;
  resource: () => unknown;
  host: string;
  port: number;
  accessToken?: AccessTokenOptions | null;
}

const MAX_BODY_BYTES = 1024 * 1024;

export function createX402Server(options: X402ServerOptions): Server {
  const { facilitator, requirements, resourcePath, resource, accessToken = null } = options;

  return createServer(async (req, res) => {
    setCors(res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/healthz") {
        sendJson(res, 200, { status: "ok", network: requirements.network });
        return;
      }
      if (req.method === "GET" && url.pathname === "/requirements") {
        sendJson(res, 200, requirements);
        return;
      }
      if (req.method === "GET" && url.pathname === "/") {
        sendJson(res, 200, {
          service: "encore-x402",
          resource: resourcePath,
          network: requirements.network,
          amount: requirements.amount,
          asset: requirements.asset,
          payTo: requirements.payTo,
          feePayer: requirements.extra.feePayer,
        });
        return;
      }
      if (req.method === "GET" && url.pathname === resourcePath) {
        await handleResource(req, res, facilitator, requirements, resource, accessToken);
        return;
      }
      if (req.method === "POST" && url.pathname === "/verify") {
        const body = await readJson(req);
        const payload = extractPayload(body);
        sendJson(res, 200, await facilitator.verify(payload));
        return;
      }
      if (req.method === "POST" && url.pathname === "/settle") {
        const body = await readJson(req);
        const payload = extractPayload(body);
        const settlement = await facilitator.settle(payload);
        sendJson(res, settlement.success ? 200 : 502, settlement);
        return;
      }
      sendJson(res, 404, { error: { code: "not_found", message: "Route not found." } });
    } catch (error) {
      if (error instanceof X402Error) {
        sendJson(res, error.status, {
          error: { code: error.code, message: error.message },
          accepts: error.status === 402 ? [requirements] : undefined,
        });
        return;
      }
      sendJson(res, 500, {
        error: {
          code: "internal_error",
          message: error instanceof Error ? error.message : String(error),
        },
      });
    }
  });
}

async function handleResource(
  req: IncomingMessage,
  res: ServerResponse,
  facilitator: Facilitator,
  requirements: PaymentRequirements,
  resource: () => unknown,
  accessToken: AccessTokenOptions | null,
): Promise<void> {
  const header = req.headers["x-payment"];
  if (typeof header !== "string" || header.trim() === "") {
    sendJson(res, 402, buildPaymentRequired(requirements));
    return;
  }

  const claims = accessToken === null ? null : authenticate(req, accessToken);

  let payload: PaymentPayload;
  try {
    payload = decodePaymentHeader(header);
  } catch (error) {
    sendJson(res, 400, {
      error: { code: "invalid_payment_header", message: errorMessage(error) },
      accepts: [requirements],
    });
    return;
  }

  const verification = await facilitator.verify(payload);
  if (!verification.isValid) {
    sendJson(res, 402, {
      error: { code: "settlement_failed", message: verification.invalidReason ?? "Payment failed." },
      accepts: [requirements],
    });
    return;
  }
  if (
    accessToken !== null &&
    accessToken.bindPayer &&
    claims !== null &&
    verification.payer !== claims.sub
  ) {
    sendJson(res, 403, {
      error: {
        code: "payer_mismatch",
        message: "The payment sender does not match the access token subject.",
      },
    });
    return;
  }

  const settlement = await facilitator.settle(payload);
  if (!settlement.success) {
    sendJson(res, 402, {
      error: { code: "settlement_failed", message: settlement.errorReason ?? "Payment failed." },
      accepts: [requirements],
      settlement,
    });
    return;
  }

  sendJson(res, 200, {
    resource: resource(),
    settlement: settlement satisfies SettlementResponse,
    access: claims === null ? null : { sub: claims.sub, purpose: claims.purpose },
  });
}

function extractPayload(body: Record<string, unknown>): PaymentPayload {
  const candidate = body.paymentPayload ?? body.payment_payload ?? body;
  if (candidate === null || typeof candidate !== "object") {
    throw new X402Error(400, "invalid_payment_payload", "paymentPayload must be an object.");
  }
  return candidate as PaymentPayload;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw new X402Error(413, "body_too_large", "Request body exceeds 1 MiB.");
    }
    chunks.push(buffer);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (parsed === null || typeof parsed !== "object") {
      throw new Error("body is not an object");
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    throw new X402Error(400, "invalid_json", `Could not parse JSON: ${errorMessage(error)}`);
  }
}

function setCors(res: ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, X-PAYMENT, X-Access-Token, Authorization",
  );
  res.setHeader("Access-Control-Expose-Headers", "X-PAYMENT-RESPONSE");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const encoded = JSON.stringify(body, (_, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(encoded),
  });
  res.end(encoded);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
