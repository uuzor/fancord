import {
  AccountAddress,
  ConcordiumGRPCWebClient,
  ContractAddress,
  ContractDryRun,
  ContractName,
  EntrypointName,
} from "@concordium/web-sdk";

import type { McpConfig } from "./config.js";

export interface MembershipCheck {
  has_access: boolean;
  contract: string;
  profile_id: number;
  min_tier: number;
  checked_at: string;
}

export class MembershipError extends Error {
  constructor(message: string, readonly code = "membership_unavailable") {
    super(message);
    this.name = "MembershipError";
  }
}

export function parseContractAddress(value: string): ContractAddress.Type {
  const [indexRaw, subindexRaw = "0"] = value.split(",").map((part) => part.trim());
  const index = BigInt(indexRaw ?? "");
  const subindex = BigInt(subindexRaw);
  if (index < 0n || subindex < 0n) {
    throw new Error(`Invalid contract address ${value}`);
  }
  return ContractAddress.create(index, subindex);
}

function serializeHasAccess(
  fanAccount: string,
  profileId: number,
  minTier: number,
): ArrayBuffer {
  const account = AccountAddress.fromBase58(fanAccount);
  const bytes = new Uint8Array(42);
  bytes.set(account.decodedAddress, 0);
  const view = new DataView(bytes.buffer);
  view.setBigUint64(32, BigInt(profileId), true);
  view.setUint16(40, minTier, true);
  return bytes.buffer;
}

export class MembershipClient {
  private readonly grpc: ConcordiumGRPCWebClient;
  private readonly contract: ContractAddress.Type;
  private readonly contractName: ContractName.Type;
  private readonly contractLabel: string;

  constructor(config: McpConfig) {
    const scheme = config.grpcSecure ? "https" : "http";
    this.grpc = new ConcordiumGRPCWebClient(
      `${scheme}://${config.grpcHost}`,
      config.grpcPort,
      { timeout: config.membershipTimeoutMs },
    );
    this.contract = parseContractAddress(config.membershipContract);
    this.contractName = ContractName.fromString(config.membershipContractName);
    this.contractLabel = config.membershipContract;
  }

  async hasAccess(
    fanAccount: string,
    profileId: number,
    minTier: number,
  ): Promise<MembershipCheck> {
    try {
      const dryRun = new ContractDryRun(this.grpc, this.contract, this.contractName);
      const result = await dryRun.invokeMethod(
        EntrypointName.fromString("hasAccess"),
        {},
        (input: ArrayBuffer) => input,
        serializeHasAccess(fanAccount, profileId, minTier),
      );
      if (result.tag !== "success" || result.returnValue === undefined) {
        const reason =
          result.tag === "failure" ? JSON.stringify(result.reason) : "no return value";
        throw new Error(`hasAccess failed: ${reason}`);
      }
      const bytes = result.returnValue.buffer;
      if (bytes.length !== 1 || (bytes[0] !== 0 && bytes[0] !== 1)) {
        throw new Error(`hasAccess returned an unexpected value (${bytes.length} bytes).`);
      }
      return {
        has_access: bytes[0] === 1,
        contract: this.contractLabel,
        profile_id: profileId,
        min_tier: minTier,
        checked_at: new Date().toISOString(),
      };
    } catch (error) {
      if (error instanceof MembershipError) throw error;
      throw new MembershipError(
        `Membership check failed for profile ${profileId} on ${this.contractLabel}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
