export interface SignerConfig {
  host: string;
  port: number;
  token: string;
  registryContract: string;
  sender: string;
  clientBin: string;
  clientConfig: string | null;
  grpcIp: string;
  grpcPort: number;
  secure: boolean;
  energy: number;
  timeoutMs: number;
  password: string;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (value === undefined || value === '') throw new Error(`${name} is required`);
  return value;
}

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
  return value;
}

function boolean(env: NodeJS.ProcessEnv, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

export function loadSignerConfig(env: NodeJS.ProcessEnv = process.env): SignerConfig {
  const clientConfig = env.SIGNER_CLIENT_CONFIG?.trim();
  return {
    host: env.SIGNER_HOST?.trim() || '127.0.0.1',
    port: integer(env, 'SIGNER_PORT', 8090),
    token: required(env, 'SIGNER_TOKEN'),
    registryContract: env.SIGNER_REGISTRY_CONTRACT?.trim() || '13291',
    sender: required(env, 'SIGNER_SENDER'),
    clientBin: env.SIGNER_CLIENT_BIN?.trim() || 'concordium-client',
    clientConfig: clientConfig === undefined || clientConfig === '' ? null : clientConfig,
    grpcIp: env.SIGNER_GRPC_IP?.trim() || 'grpc.testnet.concordium.com',
    grpcPort: integer(env, 'SIGNER_GRPC_PORT', 20000),
    secure: boolean(env, 'SIGNER_SECURE', true),
    energy: integer(env, 'SIGNER_ENERGY', 20000),
    timeoutMs: integer(env, 'SIGNER_TIMEOUT_MS', 180000),
    password: required(env, 'SIGNER_PASSWORD'),
  };
}
