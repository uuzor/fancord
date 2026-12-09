import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

export type TransportKind = "stdio" | "http";

export interface McpConfig {
  transport: TransportKind;
  host: string;
  port: number;
  verifierUrl: string;
  x402Url: string;
  agentRegistryUrl: string;
  agentRegistryTimeoutMs: number;
  grpcHost: string;
  grpcPort: number;
  grpcSecure: boolean;
  membershipContract: string;
  membershipContractName: string;
  membershipTimeoutMs: number;
  dataDir: string;
  httpToken: string | null;
  accessTokenSecret: string;
  accessTokenTtlSeconds: number;
  orderTtlSeconds: number;
  policyRetentionDays: number;
}

function integer(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) throw new Error(`expected an integer, got ${value}`);
  return parsed;
}

function url(value: string | undefined, fallback: string): string {
  return (value ?? fallback).replace(/\/+$/, "");
}

function boolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): McpConfig {
  const transport = (env.MCP_TRANSPORT ?? "stdio").trim().toLowerCase();
  if (transport !== "stdio" && transport !== "http") {
    throw new Error("MCP_TRANSPORT must be stdio or http");
  }

  const accessTokenSecret =
    env.MCP_ACCESS_TOKEN_SECRET?.trim() || randomBytes(32).toString("hex");
  if (env.MCP_ACCESS_TOKEN_SECRET === undefined) {
    console.warn(
      "MCP_ACCESS_TOKEN_SECRET is not set; using an ephemeral secret. Access tokens will not survive a restart.",
    );
  }

  return {
    transport,
    host: env.MCP_HOST ?? "127.0.0.1",
    port: integer(env.MCP_PORT, 8093),
    verifierUrl: url(env.MCP_VERIFIER_URL, "http://127.0.0.1:8088"),
    x402Url: url(env.MCP_X402_URL, "http://127.0.0.1:8092"),
    agentRegistryUrl: url(
      env.MCP_AGENT_REGISTRY_URL,
      "https://agent-registry-mcp.concordium.com",
    ),
    agentRegistryTimeoutMs: integer(env.MCP_AGENT_REGISTRY_TIMEOUT_MS, 15_000),
    grpcHost: env.MCP_GRPC_HOST ?? "grpc.testnet.concordium.com",
    grpcPort: integer(env.MCP_GRPC_PORT, 20_000),
    grpcSecure: boolean(env.MCP_GRPC_SECURE, true),
    membershipContract: env.MCP_MEMBERSHIP_CONTRACT ?? "13295,0",
    membershipContractName: env.MCP_MEMBERSHIP_CONTRACT_NAME ?? "FanMembership",
    membershipTimeoutMs: integer(env.MCP_MEMBERSHIP_TIMEOUT_MS, 15_000),
    dataDir: resolve(env.MCP_DATA_DIR ?? "data"),
    httpToken: env.MCP_HTTP_TOKEN?.trim() || null,
    accessTokenSecret,
    accessTokenTtlSeconds: integer(env.MCP_ACCESS_TOKEN_TTL_SECONDS, 300),
    orderTtlSeconds: integer(env.MCP_ORDER_TTL_SECONDS, 300),
    policyRetentionDays: integer(env.MCP_POLICY_RETENTION_DAYS, 365),
  };
}
