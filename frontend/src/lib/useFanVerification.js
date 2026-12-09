import { useCallback, useEffect, useRef, useState } from "react";
import { isVerifiedFan } from "./contracts";
import {
  createVerificationRequest,
  pollVerificationRequest,
  verifyPresentation,
} from "./verifierClient";

const IDP_INDICES = (import.meta.env.VITE_CONCORDIUM_IDP_INDICES ?? "0,1,2,3,4,5,6,7")
  .split(",")
  .map((value) => Number.parseInt(value.trim(), 10))
  .filter((value) => Number.isInteger(value) && value >= 0);

const TERMINAL_STATUSES = new Set(["recorded", "failed", "record_failed", "expired"]);
const BUSY_STATUSES = new Set(["requesting", "awaiting_wallet", "verifying"]);

function errorMessage(cause) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

const idleVerification = { status: "idle", requestId: null, error: null, record: null };
const idleRegistry = { status: "idle", isVerified: null, error: null };

export function useFanVerification({ account, provider }) {
  const [verification, setVerification] = useState(idleVerification);
  const [registry, setRegistry] = useState(idleRegistry);
  const registryRun = useRef(0);

  const refreshRegistry = useCallback(async () => {
    const run = ++registryRun.current;
    if (!account) {
      setRegistry(idleRegistry);
      return;
    }

    setRegistry({ status: "loading", isVerified: null, error: null });
    try {
      const isVerified = await isVerifiedFan(account);
      if (run === registryRun.current) setRegistry({ status: "ready", isVerified, error: null });
    } catch (cause) {
      if (run === registryRun.current) {
        setRegistry({ status: "error", isVerified: null, error: errorMessage(cause) });
      }
    }
  }, [account]);

  useEffect(() => {
    void refreshRegistry();
  }, [refreshRegistry]);

  const verify = useCallback(async () => {
    if (!account) {
      const error = "Connect a wallet before verifying.";
      setVerification({ ...idleVerification, status: "failed", error });
      return { ok: false, error };
    }
    if (!provider || typeof provider.requestVerifiablePresentation !== "function") {
      const error =
        "This wallet does not expose requestVerifiablePresentation. Update the Concordium browser wallet.";
      setVerification({ ...idleVerification, status: "failed", error });
      return { ok: false, error };
    }

    let requestId = null;
    setVerification({ ...idleVerification, status: "requesting" });

    try {
      const created = await createVerificationRequest({ account, purpose: "fan" });
      requestId = created.request_id;
      const walletRequest = created.wallet_request ?? created;
      const challenge = walletRequest?.challenge;
      const statement = walletRequest?.statement;

      if (typeof challenge !== "string" || !Array.isArray(statement) || statement.length === 0) {
        throw new Error("The verifier returned an incomplete wallet request.");
      }

      setVerification({ ...idleVerification, status: "awaiting_wallet", requestId });
      const presentation = await provider.requestVerifiablePresentation(challenge, [
        {
          idQualifier: { type: "cred", issuers: IDP_INDICES },
          statement,
        },
      ]);

      setVerification({ ...idleVerification, status: "verifying", requestId });
      let result = await verifyPresentation(requestId, presentation);
      if (result?.status && !TERMINAL_STATUSES.has(result.status)) {
        result = await pollVerificationRequest(requestId);
      }

      if (result?.status !== "recorded") {
        const error =
          result?.error?.message ?? `Verification ended with status ${result?.status ?? "unknown"}.`;
        setVerification({ ...idleVerification, status: "failed", requestId, error });
        return { ok: false, error, result };
      }

      setVerification({
        status: "recorded",
        requestId,
        error: null,
        record: result.record ?? null,
      });
      await refreshRegistry();
      return { ok: true, result };
    } catch (cause) {
      const error = errorMessage(cause);
      setVerification({ ...idleVerification, status: "failed", requestId, error });
      return { ok: false, error };
    }
  }, [account, provider, refreshRegistry]);

  return {
    verification,
    registry,
    verify,
    refreshRegistry,
    isBusy: BUSY_STATUSES.has(verification.status),
    isVerified: registry.isVerified === true,
  };
}
