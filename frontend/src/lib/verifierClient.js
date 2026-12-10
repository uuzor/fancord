const configuredBase = (import.meta.env.VITE_VERIFIER_API_URL ?? "").trim();
const BASE_URL = (configuredBase || (import.meta.env.DEV ? "/verifier" : "http://127.0.0.1:8088")).replace(
  /\/+$/,
  "",
);

export class VerifierApiError extends Error {
  constructor(message, { status = 0, code = "verifier_error", requestId = null } = {}) {
    super(message);
    this.name = "VerifierApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

async function request(path, init = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new VerifierApiError(
      `Could not reach the verifier API at ${BASE_URL}. Start the backend and try again.`,
      { code: "network_error" },
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Some failures return an empty body; the status code still tells the story.
  }

  if (!response.ok) {
    const error = payload?.error;
    throw new VerifierApiError(error?.message ?? `Verifier API returned HTTP ${response.status}.`, {
      status: response.status,
      code: error?.code ?? "verifier_error",
    });
  }

  return payload;
}

export async function createVerificationRequest({ account, purpose = "fan", profileId = null }) {
  const body = { account, purpose };
  if (profileId !== null) body.profile_id = profileId;
  return request("/v1/verification/requests", { method: "POST", body: JSON.stringify(body) });
}

export async function getVerificationRequest(requestId) {
  return request(`/v1/verification/requests/${encodeURIComponent(requestId)}`);
}

export async function verifyPresentation(requestId, presentation) {
  try {
    return await request(`/v1/verification/requests/${encodeURIComponent(requestId)}/verify`, {
      method: "POST",
      body: JSON.stringify({ presentation }),
    });
  } catch (cause) {
    if (cause instanceof VerifierApiError) cause.requestId = requestId;
    throw cause;
  }
}

export async function pollVerificationRequest(
  requestId,
  { timeoutMs = 20_000, intervalMs = 1_000 } = {},
) {
  const terminal = new Set(["recorded", "failed", "record_failed", "expired"]);
  const deadline = Date.now() + timeoutMs;
  let last = null;

  while (Date.now() < deadline) {
    last = await getVerificationRequest(requestId);
    if (terminal.has(last?.status)) return last;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return last;
}
