import type { X402Network } from "./types.js";

export interface X402Config {
  host: string;
  port: number;
  network: X402Network;
  payTo: string;
  sponsorAccount: string;
  sponsorPrivateKey: string;
  resourcePath: string;
  resourceDescription: string;
  resourceMimeType: string;
  priceMicroCcd: bigint;
  maxTimeoutSeconds: number;
  grpcIp: string;
  grpcPort: number;
  secure: boolean;
  finalityTimeoutMs: number;
  accessTokenSecret: string | null;
  requireAccessToken: boolean;
  bindAccessTokenToPayer: boolean;
  accessTokenPurpose: string;
}

const GENESIS: Record<string, string> = {
  testnet: "4221332d34e1694168c2a0c0b3fd0f27",
  mainnet: "9dd9ca4d19e9393877d2c44b70f89acb",
};

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (value === undefined || value === "") throw new Error(`${name} is required`);
  return value;
}

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
  return value;
}

function boolean(env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

export function loadX402Config(env: NodeJS.ProcessEnv = process.env): X402Config {
  const networkName = env.X402_NETWORK?.trim().toLowerCase() || "testnet";
  const genesis = env.X402_GENESIS_HASH?.trim() || GENESIS[networkName];
  if (genesis === undefined) {
    throw new Error("X402_NETWORK must be testnet or mainnet, or set X402_GENESIS_HASH");
  }

  const requireAccessToken = boolean(env, "X402_REQUIRE_ACCESS_TOKEN", true);
  const accessTokenSecret = env.X402_ACCESS_TOKEN_SECRET?.trim() || null;
  if (requireAccessToken && accessTokenSecret === null) {
    throw new Error("X402_ACCESS_TOKEN_SECRET is required when X402_REQUIRE_ACCESS_TOKEN is enabled");
  }

  return {
    host: env.X402_HOST?.trim() || "127.0.0.1",
    port: integer(env, "X402_PORT", 8092),
    network: `ccd:${genesis}`,
    payTo: required(env, "X402_PAY_TO"),
    sponsorAccount: required(env, "X402_SPONSOR_ACCOUNT"),
    sponsorPrivateKey: required(env, "X402_SPONSOR_PRIVATE_KEY"),
    resourcePath: env.X402_RESOURCE_PATH?.trim() || "/premium/ticket-guide",
    resourceDescription:
      env.X402_RESOURCE_DESCRIPTION?.trim() || "Verified ticket guidance for Encore agents",
    resourceMimeType: env.X402_RESOURCE_MIME_TYPE?.trim() || "application/json",
    priceMicroCcd: BigInt(required(env, "X402_PRICE_MICRO_CCD")),
    maxTimeoutSeconds: integer(env, "X402_MAX_TIMEOUT_SECONDS", 60),
    grpcIp: env.X402_GRPC_IP?.trim() || "grpc.testnet.concordium.com",
    grpcPort: integer(env, "X402_GRPC_PORT", 20000),
    secure: boolean(env, "X402_SECURE", true),
    finalityTimeoutMs: integer(env, "X402_FINALITY_TIMEOUT_MS", 120_000),
    accessTokenSecret,
    requireAccessToken,
    bindAccessTokenToPayer: boolean(env, "X402_BIND_PAYER", true),
    accessTokenPurpose: env.X402_ACCESS_TOKEN_PURPOSE?.trim() || "fan",
  };
}
