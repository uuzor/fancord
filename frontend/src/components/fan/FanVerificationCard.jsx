import { Button } from "@/components/ui/button";
import { useWallet } from "@/lib/WalletContext";
import { useFanVerification } from "@/lib/useFanVerification";
import NetworkSwitchButton from "./NetworkSwitchButton";
import PixelIcon from "./PixelIcon";

const VERIFICATION_LABELS = {
  idle: "Not started",
  requesting: "Creating challenge…",
  awaiting_wallet: "Confirm in wallet…",
  verifying: "Verifying proof…",
  recorded: "Proof recorded",
  failed: "Failed",
};

const REGISTRY_LABELS = {
  idle: "Not checked",
  loading: "Checking registry…",
  ready: "Registry checked",
  error: "Registry unavailable",
};

function shortHash(value) {
  return value ? `${value.slice(0, 10)}…${value.slice(-6)}` : null;
}

export default function FanVerificationCard() {
  const { account, isConnected, provider, isExpectedNetwork, expectedNetwork } = useWallet();
  const { verification, registry, verify, refreshRegistry, isBusy, isVerified } = useFanVerification({
    account,
    provider,
  });

  const verificationLabel = VERIFICATION_LABELS[verification.status] ?? verification.status;
  const registryLabel = REGISTRY_LABELS[registry.status] ?? registry.status;
  const badgeLabel = isVerified
    ? "Verified fan"
    : registry.status === "loading"
      ? "Checking…"
      : registry.status === "error"
        ? "Status unknown"
        : "Not verified";

  return (
    <section className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <PixelIcon name="check" size={16} className="text-primary" />
            Fan verification
          </h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Prove age and residence with Concordium ID. The proof is generated in your wallet; Encore only receives a
            yes/no result and an expiry.
          </p>
        </div>
        <span
          className={
            isVerified
              ? "rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300 ring-1 ring-inset ring-emerald-400/20"
              : registry.status === "error"
                ? "rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-200 ring-1 ring-inset ring-amber-400/20"
                : "rounded-full bg-white/[0.05] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground ring-1 ring-inset ring-white/10"
          }
        >
          {badgeLabel}
        </span>
      </div>

      {!isConnected ? (
        <p className="mt-4 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          Connect a wallet to check verification or start the Concordium ID proof.
        </p>
      ) : (
        <>
          <dl className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-black/20 px-3">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-xs text-muted-foreground">Registry status</dt>
              <dd className="text-right text-xs">
                {registry.status === "loading" ? (
                  <span className="text-muted-foreground">{registryLabel}</span>
                ) : isVerified ? (
                  <span className="font-medium text-emerald-300">isVerifiedFan = true</span>
                ) : registry.status === "ready" ? (
                  <span className="text-muted-foreground">isVerifiedFan = false</span>
                ) : (
                  <span className="text-amber-200">{registryLabel}</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-xs text-muted-foreground">Proof request</dt>
              <dd className="text-right text-xs">
                <span className={verification.status === "failed" ? "text-red-200" : "text-foreground"}>
                  {verificationLabel}
                </span>
                {verification.requestId ? (
                  <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                    {shortHash(verification.requestId)}
                  </span>
                ) : null}
              </dd>
            </div>
          </dl>

          {!isExpectedNetwork ? (
            <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
              <p>
                Switch the wallet to {expectedNetwork} before verifying. The verifier request is bound to the configured
                network.
              </p>
              <NetworkSwitchButton className="mt-2.5 border-amber-300/30 bg-amber-300/[0.06] text-amber-100 hover:bg-amber-300/[0.12]" />
            </div>
          ) : null}

          {verification.error ? (
            <p className="mt-3 rounded-xl border border-red-400/20 bg-red-500/[0.08] px-3 py-2.5 text-xs leading-relaxed text-red-100">
              {verification.error}
            </p>
          ) : null}

          {registry.error ? (
            <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
              Could not read FanRegistry: {registry.error}
            </p>
          ) : null}

          {verification.status === "recorded" && registry.status === "ready" && !isVerified ? (
            <p className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.08] px-3 py-2.5 text-xs leading-relaxed text-foreground/80">
              The proof was recorded, but the registry still reports false. Refresh the status in a moment.
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void verify()}
              disabled={isBusy || !isExpectedNetwork}
              className="gap-2"
            >
              <PixelIcon name="check" size={13} />
              {isBusy ? "Verifying…" : isVerified ? "Re-verify" : "Verify with Concordium ID"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void refreshRegistry()}
              disabled={registry.status === "loading"}
            >
              Refresh status
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
