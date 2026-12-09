import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import Rail from "@/components/fan/Rail";
import FanVerificationCard from "@/components/fan/FanVerificationCard";
import NetworkSwitchButton from "@/components/fan/NetworkSwitchButton";
import PixelIcon from "@/components/fan/PixelIcon";
import { Button } from "@/components/ui/button";
import { requestTestnetCcd } from "@/lib/faucet";
import { useWallet } from "@/lib/WalletContext";

export const Route = createFileRoute("/connect")({
  head: () => ({
    meta: [
      { title: "Connect wallet · Encore" },
      {
        name: "description",
        content: "Connect your Concordium wallet to verify your fan identity, join clubs and buy tickets.",
      },
    ],
  }),
  component: ConnectPage,
});

function StatusRow({ label, children, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] py-3 last:border-0">
      <dt className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
      <dd className={mono ? "max-w-[62%] break-all text-right font-mono text-xs" : "text-right text-sm"}>
        {children}
      </dd>
    </div>
  );
}

function ConnectPage() {
  const {
    account,
    shortAccount,
    isConnected,
    isLoading,
    isConnecting,
    hasWallet,
    chain,
    network,
    expectedNetwork,
    isExpectedNetwork,
    error,
    connect,
    disconnect,
  } = useWallet();
  const [copied, setCopied] = useState(false);
  const [faucet, setFaucet] = useState({ status: "idle", error: null, submissionId: null });

  useEffect(() => {
    setFaucet({ status: "idle", error: null, submissionId: null });
  }, [account]);

  const copyAddress = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const requestCcd = async () => {
    setFaucet({ status: "requesting", error: null, submissionId: null });
    try {
      const { submissionId } = await requestTestnetCcd(account);
      setFaucet({ status: "success", error: null, submissionId });
    } catch (cause) {
      setFaucet({
        status: "error",
        error: cause instanceof Error ? cause.message : "Could not request testnet CCD.",
        submissionId: null,
      });
    }
  };

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[72px_minmax(0,1fr)]">
      <Rail active="wallet" />

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto w-full max-w-5xl">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <PixelIcon name="arrow" size={13} className="rotate-180" />
            Explore clubs
          </Link>

          <header className="mt-10 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground ring-1 ring-inset ring-white/10">
              <PixelIcon name="user" size={12} />
              Concordium wallet
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-[-0.035em] sm:text-5xl">Connect your wallet</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              Your wallet is your account. Connect the Concordium browser wallet to prove fan eligibility, join a
              club and sign ticket or merch purchases without sharing personal data with Encore.
            </p>
          </header>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Wallet session</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isConnected ? "Connected to the browser wallet." : "No wallet connected yet."}
                  </p>
                </div>
                <span
                  className={
                    isConnected
                      ? "rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300 ring-1 ring-inset ring-emerald-400/20"
                      : "rounded-full bg-white/[0.05] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground ring-1 ring-inset ring-white/10"
                  }
                >
                  {isConnected ? "Connected" : "Disconnected"}
                </span>
              </div>

              <dl className="mt-4">
                <StatusRow label="Wallet">
                  {isLoading ? "Checking…" : hasWallet ? "Concordium browser wallet" : "Not detected"}
                </StatusRow>
                <StatusRow label="Account" mono>
                  {account ? account : "—"}
                </StatusRow>
                <StatusRow label="Network">
                  {chain ? (
                    <span className={isExpectedNetwork ? "" : "text-amber-300"}>
                      {network === "custom" ? "Custom chain" : network}
                      {isExpectedNetwork ? "" : ` · expected ${expectedNetwork}`}
                    </span>
                  ) : (
                    "—"
                  )}
                </StatusRow>
                <StatusRow label="Genesis" mono>
                  {chain ? `${chain.slice(0, 16)}…${chain.slice(-8)}` : "—"}
                </StatusRow>
              </dl>

              {!isLoading && !hasWallet ? (
                <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
                  Install the Concordium browser wallet, unlock it, then reload this page. The extension injects the
                  wallet API the app uses.
                </p>
              ) : null}

              {chain && !isExpectedNetwork ? (
                <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
                  <p>
                    This app is configured for {expectedNetwork}. Switch networks in the wallet before joining a club
                    or signing a transaction.
                  </p>
                  <NetworkSwitchButton className="mt-2.5 border-amber-300/30 bg-amber-300/[0.06] text-amber-100 hover:bg-amber-300/[0.12]" />
                </div>
              ) : null}

              {error ? (
                <p className="mt-4 rounded-xl border border-red-400/20 bg-red-500/[0.08] px-3 py-2.5 text-xs leading-relaxed text-red-100">
                  {error}
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-2">
                {isConnected ? (
                  <>
                    <Button type="button" onClick={copyAddress} className="gap-2">
                      <PixelIcon name={copied ? "check" : "user"} size={13} />
                      {copied ? "Address copied" : `Copy ${shortAccount}`}
                    </Button>
                    {expectedNetwork === "testnet" ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={requestCcd}
                        disabled={!isExpectedNetwork || faucet.status === "requesting"}
                        title={!isExpectedNetwork ? `Switch the wallet to ${expectedNetwork} first` : undefined}
                        className="gap-2"
                      >
                        <PixelIcon name="gem" size={13} />
                        {faucet.status === "requesting" ? "Requesting CCD…" : "Get testnet CCD"}
                      </Button>
                    ) : null}
                    <Button type="button" variant="outline" onClick={disconnect}>
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button type="button" onClick={connect} disabled={isConnecting || isLoading} className="gap-2">
                    <PixelIcon name="user" size={13} />
                    {isConnecting ? "Waiting for wallet…" : "Connect wallet"}
                  </Button>
                )}
              </div>

              {faucet.status === "success" ? (
                <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-emerald-100/90">
                  Testnet CCD requested.{" "}
                  {faucet.submissionId
                    ? `Submission ${faucet.submissionId.slice(0, 10)}…${faucet.submissionId.slice(-6)}.`
                    : "It should arrive shortly."}
                </p>
              ) : null}

              {faucet.error ? (
                <p className="mt-4 rounded-xl border border-red-400/20 bg-red-500/[0.08] px-3 py-2.5 text-xs leading-relaxed text-red-100">
                  {faucet.error}
                </p>
              ) : null}
            </section>

            <aside className="rounded-2xl border border-primary/20 bg-[radial-gradient(130%_130%_at_0%_0%,rgba(124,92,255,0.20),rgba(17,17,22,0.92)_62%)] p-5 sm:p-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                What this unlocks
              </h2>
              <ul className="mt-4 space-y-4 text-sm">
                <li className="flex gap-3">
                  <PixelIcon name="check" size={14} className="mt-0.5 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">Fan verification.</strong> Prove age and
                    jurisdiction with Concordium ID without sharing the underlying data.
                  </span>
                </li>
                <li className="flex gap-3">
                  <PixelIcon name="check" size={14} className="mt-0.5 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">Club membership.</strong> Join a club tier and
                    carry the membership badge in your wallet.
                  </span>
                </li>
                <li className="flex gap-3">
                  <PixelIcon name="check" size={14} className="mt-0.5 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">Tickets and merch.</strong> Sign purchases and
                    resales from the wallet. Encore never holds your keys.
                  </span>
                </li>
              </ul>
              <p className="mt-5 border-t border-white/[0.08] pt-4 text-[11px] leading-relaxed text-muted-foreground">
                Contract signing is added in the next phases. This page establishes the wallet session and the
                Concordium ID verification request.
              </p>
            </aside>
          </div>

          <FanVerificationCard />
        </div>
      </main>
    </div>
  );
}
