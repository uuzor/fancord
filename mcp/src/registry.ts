import type { McpConfig } from "./config.js";
import { fetchJson, isRecord, UpstreamError } from "./http.js";
import type { BadgeVerdict } from "./types.js";

export async function checkAgentBadge(
  config: McpConfig,
  badge: string,
): Promise<BadgeVerdict> {
  const checkedAt = new Date().toISOString();
  let body: unknown;
  try {
    body = await fetchJson(
      `${config.agentRegistryUrl}/v1/check-badge/${encodeURIComponent(badge)}`,
      {},
      config.agentRegistryTimeoutMs,
    );
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) {
      return {
        badge,
        valid: false,
        owner_account: null,
        status: null,
        network: null,
        agent_uri: null,
        issues: [{ severity: "error", message: "Badge was not found." }],
        checked_at: checkedAt,
      };
    }
    throw error;
  }

  if (!isRecord(body)) throw new Error("Agent Registry returned a non-object response.");
  const onChain = isRecord(body.on_chain) ? body.on_chain : null;
  return {
    badge,
    valid: body.badge_valid === true,
    owner_account:
      typeof onChain?.owner_account === "string" ? onChain.owner_account : null,
    status: typeof onChain?.status === "string" ? onChain.status : null,
    network: typeof body.network === "string" ? body.network : null,
    agent_uri:
      typeof body.agent_uri === "string"
        ? body.agent_uri
        : typeof onChain?.agent_uri === "string"
          ? onChain.agent_uri
          : null,
    issues: Array.isArray(body.issues) ? body.issues : [],
    checked_at: checkedAt,
  };
}
