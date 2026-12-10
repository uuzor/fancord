const REGISTRY_INDEX = BigInt(import.meta.env.VITE_FAN_REGISTRY ?? "13291");
const GRPC_HOST =
  import.meta.env.VITE_CONCORDIUM_NODE_HOST ??
  import.meta.env.VITE_CONCORDIUM_NODE ??
  "https://grpc.testnet.concordium.com";
const GRPC_PORT = Number(import.meta.env.VITE_CONCORDIUM_NODE_PORT ?? 20000);
const GRPC_TIMEOUT_MS = 15_000;

let clientPromise = null;

async function getClient() {
  if (typeof window === "undefined") throw new Error("Contract reads are only available in the browser.");
  if (!clientPromise) {
    clientPromise = import("@concordium/web-sdk/grpc").then(
      ({ ConcordiumGRPCWebClient }) =>
        new ConcordiumGRPCWebClient(GRPC_HOST, GRPC_PORT, { timeout: GRPC_TIMEOUT_MS }),
    );
  }
  return clientPromise;
}

export async function isVerifiedFan(account) {
  if (!account) return false;

  const [sdk, client] = await Promise.all([import("@concordium/web-sdk/types"), getClient()]);
  const address = sdk.AccountAddress.fromBase58(account);
  const bytes = sdk.AccountAddress.toBuffer(address);
  const parameter = sdk.Parameter.fromBuffer(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );

  const result = await client.invokeContract({
    contract: sdk.ContractAddress.create(REGISTRY_INDEX, 0n),
    method: sdk.ReceiveName.fromString("FanRegistry.isVerifiedFan"),
    parameter,
    energy: sdk.Energy.create(10_000n),
  });

  if (result.tag !== "success" || !result.returnValue) return false;
  return result.returnValue.buffer[0] === 1;
}

export const registryConfig = {
  index: REGISTRY_INDEX,
  grpcHost: GRPC_HOST,
  grpcPort: GRPC_PORT,
};
