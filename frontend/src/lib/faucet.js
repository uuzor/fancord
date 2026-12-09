const FAUCET_URL = (
  import.meta.env.VITE_CCD_FAUCET_URL ?? "https://wallet-proxy.testnet.concordium.com/v0/testnetGTUDrop"
).replace(/\/+$/, "");

const ACCOUNT_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{50}$/;

export async function requestTestnetCcd(account) {
  if (!ACCOUNT_ADDRESS.test(account ?? "")) {
    throw new Error("Connect a valid Concordium account before requesting testnet CCD.");
  }

  const response = await fetch(`${FAUCET_URL}/${encodeURIComponent(account)}`, {
    method: "PUT",
    headers: { Accept: "application/json" },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const detail = body?.message ?? body?.error ?? text;
    throw new Error(
      detail
        ? `Faucet request failed (HTTP ${response.status}): ${detail}`
        : `Faucet request failed (HTTP ${response.status}).`,
    );
  }

  return { submissionId: body?.submissionId ?? null };
}
