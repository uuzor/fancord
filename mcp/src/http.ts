export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

export async function fetchJson(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text.length === 0 ? null : JSON.parse(text);
  } catch {
    body = text;
  }

  if (!response.ok) {
    const record = isRecord(body) ? body : null;
    const error = record !== null && isRecord(record.error) ? record.error : null;
    throw new UpstreamError(
      typeof error?.message === "string"
        ? error.message
        : `Upstream returned HTTP ${response.status}`,
      response.status,
      typeof error?.code === "string" ? error.code : "upstream_error",
      body,
    );
  }
  return body;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
