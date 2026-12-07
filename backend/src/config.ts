export const DEFAULT_TESTNET_VERIFIER =
  'https://web3id-verifier.testnet.concordium.com/v0/verify';
export const DEFAULT_MAINNET_VERIFIER =
  'https://web3id-verifier.mainnet.concordium.software/v0/verify';

export type Network = 'testnet' | 'mainnet';
export type RecorderKind = 'file' | 'http' | 'concordium-client';

export interface Config {
  host: string;
  port: number;
  dbPath: string;
  network: Network;
  verifierUrl: string;
  verifierTimeoutMs: number;
  challengeTtlSeconds: number;
  verificationTtlDays: number;
  minAge: number;
  restrictedCountries: string[];
  allowedIdpIndices: number[];
  allowedWeb3Issuers: string[];
  requireAccountBinding: boolean;
  managerStatementJson: string | null;
  corsOrigin: string;
  recorder: RecorderKind;
  auditFile: string;
  recordUrl: string | null;
  recordToken: string | null;
  registryContract: string | null;
  sender: string | null;
  clientBin: string;
  clientGrpcHost: string | null;
  clientGrpcPort: number | null;
  clientEnergy: number;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) throw new Error(`expected an integer, got ${value}`);
  return parsed;
}

function float(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) throw new Error(`expected a number, got ${value}`);
  return parsed;
}

function csv(value: string | undefined, fallback: string[] = []): string[] {
  if (value === undefined) return fallback;
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function intCsv(value: string | undefined, fallback: number[] = []): number[] {
  return csv(value, fallback.map(String)).map((part) => {
    const parsed = Number.parseInt(part, 10);
    if (!Number.isFinite(parsed)) throw new Error(`expected an integer list, got ${part}`);
    return parsed;
  });
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const network = (env.FAN_VERIFIER_NETWORK ?? 'testnet').trim().toLowerCase();
  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error('FAN_VERIFIER_NETWORK must be testnet or mainnet');
  }

  const managerStatementJson = env.FAN_VERIFIER_MANAGER_STATEMENT_JSON ?? null;
  if (managerStatementJson !== null) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(managerStatementJson);
    } catch (error) {
      throw new Error(`FAN_VERIFIER_MANAGER_STATEMENT_JSON is not valid JSON: ${String(error)}`);
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('FAN_VERIFIER_MANAGER_STATEMENT_JSON must be a non-empty JSON array');
    }
  }

  const recorder = (env.FAN_VERIFIER_RECORDER ?? 'file').trim().toLowerCase();
  if (recorder !== 'file' && recorder !== 'http' && recorder !== 'concordium-client') {
    throw new Error('FAN_VERIFIER_RECORDER must be file, http, or concordium-client');
  }

  const grpcPort = int(env.FAN_VERIFIER_CLIENT_GRPC_PORT, 0);

  return {
    host: env.FAN_VERIFIER_HOST ?? '127.0.0.1',
    port: int(env.FAN_VERIFIER_PORT, 8088),
    dbPath: env.FAN_VERIFIER_DB ?? 'data/verifier.sqlite3',
    network,
    verifierUrl:
      env.FAN_VERIFIER_URL ??
      (network === 'testnet' ? DEFAULT_TESTNET_VERIFIER : DEFAULT_MAINNET_VERIFIER),
    verifierTimeoutMs: float(env.FAN_VERIFIER_TIMEOUT_SECONDS, 10) * 1000,
    challengeTtlSeconds: int(env.FAN_VERIFIER_CHALLENGE_TTL_SECONDS, 300),
    verificationTtlDays: int(env.FAN_VERIFIER_VERIFICATION_TTL_DAYS, 30),
    minAge: int(env.FAN_VERIFIER_MIN_AGE, 18),
    restrictedCountries: csv(env.FAN_VERIFIER_RESTRICTED_COUNTRIES, ['KP', 'IR', 'SY', 'CU']),
    allowedIdpIndices: intCsv(env.FAN_VERIFIER_ALLOWED_IDP_INDICES, [0, 1, 2, 3, 4, 5, 6, 7]),
    allowedWeb3Issuers: csv(env.FAN_VERIFIER_ALLOWED_WEB3_ISSUERS),
    requireAccountBinding: bool(env.FAN_VERIFIER_REQUIRE_ACCOUNT_BINDING, true),
    managerStatementJson,
    corsOrigin: env.FAN_VERIFIER_CORS_ORIGIN ?? '*',
    recorder,
    auditFile: env.FAN_VERIFIER_AUDIT_FILE ?? 'data/verifications.jsonl',
    recordUrl: env.FAN_VERIFIER_RECORD_URL ?? null,
    recordToken: env.FAN_VERIFIER_RECORD_TOKEN ?? null,
    registryContract: env.FAN_VERIFIER_REGISTRY_CONTRACT ?? null,
    sender: env.FAN_VERIFIER_SENDER ?? null,
    clientBin: env.FAN_VERIFIER_CLIENT_BIN ?? 'concordium-client',
    clientGrpcHost: env.FAN_VERIFIER_CLIENT_GRPC_HOST ?? null,
    clientGrpcPort: grpcPort === 0 ? null : grpcPort,
    clientEnergy: int(env.FAN_VERIFIER_CLIENT_ENERGY, 10_000),
  };
}
