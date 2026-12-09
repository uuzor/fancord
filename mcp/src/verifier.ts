import type { McpConfig } from "./config.js";
import { fetchJson, isRecord } from "./http.js";

export interface CreateVerificationInput {
  account: string;
  purpose?: "fan" | "club_manager";
  profileId?: number | null;
}

export async function createVerificationRequest(
  config: McpConfig,
  input: CreateVerificationInput,
): Promise<Record<string, unknown>> {
  const body: Record<string, unknown> = {
    account: input.account,
    purpose: input.purpose ?? "fan",
  };
  if (input.profileId !== undefined && input.profileId !== null) {
    body.profile_id = input.profileId;
  }
  const result = await fetchJson(
    `${config.verifierUrl}/v1/verification/requests`,
    { method: "POST", body: JSON.stringify(body) },
    config.agentRegistryTimeoutMs,
  );
  if (!isRecord(result)) throw new Error("Verifier returned a non-object response.");
  return result;
}

export async function verifyPresentation(
  config: McpConfig,
  requestId: string,
  presentation: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const result = await fetchJson(
    `${config.verifierUrl}/v1/verification/requests/${encodeURIComponent(requestId)}/verify`,
    { method: "POST", body: JSON.stringify({ presentation }) },
    config.agentRegistryTimeoutMs,
  );
  if (!isRecord(result)) throw new Error("Verifier returned a non-object response.");
  return result;
}

export async function getVerificationRequest(
  config: McpConfig,
  requestId: string,
): Promise<Record<string, unknown>> {
  const result = await fetchJson(
    `${config.verifierUrl}/v1/verification/requests/${encodeURIComponent(requestId)}`,
    {},
    config.agentRegistryTimeoutMs,
  );
  if (!isRecord(result)) throw new Error("Verifier returned a non-object response.");
  return result;
}

export async function getVerificationConfig(
  config: McpConfig,
): Promise<Record<string, unknown>> {
  const result = await fetchJson(
    `${config.verifierUrl}/v1/config`,
    {},
    config.agentRegistryTimeoutMs,
  );
  if (!isRecord(result)) throw new Error("Verifier returned a non-object response.");
  return result;
}
