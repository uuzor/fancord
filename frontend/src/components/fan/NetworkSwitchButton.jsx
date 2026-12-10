import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { networkForChain, useWallet } from "@/lib/WalletContext";

import PixelIcon from "./PixelIcon";

export default function NetworkSwitchButton({ className = "" }) {
  const { expectedNetwork, isExpectedNetwork, refreshChain, requestNetworkSwitch } = useWallet();
  const networkLabel = expectedNetwork.charAt(0).toUpperCase() + expectedNetwork.slice(1);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState(null);
  const pollRef = useRef(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => () => stopPolling(), []);

  useEffect(() => {
    if (!isExpectedNetwork) return;
    stopPolling();
    setState("switched");
    setOpen(false);
  }, [isExpectedNetwork]);

  const checkNow = async () => {
    const selectedChain = await refreshChain().catch(() => null);
    if (networkForChain(selectedChain) === expectedNetwork) {
      stopPolling();
      setState("switched");
      setOpen(false);
      return true;
    }
    return false;
  };

  const startWatching = () => {
    stopPolling();
    setState("waiting");
    const deadline = Date.now() + 60_000;
    pollRef.current = setInterval(async () => {
      if (Date.now() > deadline) {
        stopPolling();
        setState("error");
        setMessage("No network change detected. Check the wallet and try again.");
        return;
      }
      const selectedChain = await refreshChain().catch(() => null);
      if (networkForChain(selectedChain) === expectedNetwork) {
        stopPolling();
        setState("switched");
        setOpen(false);
      }
    }, 1500);
  };

  const handleSwitch = async () => {
    setMessage(null);
    setState("switching");
    try {
      const result = await requestNetworkSwitch(expectedNetwork);
      if (result.supported && networkForChain(result.chain) === expectedNetwork) {
        setState("switched");
        return;
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "The wallet did not switch networks.");
    }
    setOpen(true);
    startWatching();
  };

  if (isExpectedNetwork) return null;

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={handleSwitch}
        disabled={state === "switching"}
        className={className}
      >
        <PixelIcon name="bolt" size={12} />
        {state === "switching" ? "Opening wallet…" : `Switch to ${networkLabel}`}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) stopPolling();
        }}
      >
        <DialogContent className="border-white/10 bg-[#111116] text-foreground">
          <DialogHeader>
            <DialogTitle>Switch your wallet to {networkLabel}</DialogTitle>
            <DialogDescription>
              The Concordium wallet controls the selected network. This page cannot change it directly, but it will
              detect the change automatically.
            </DialogDescription>
          </DialogHeader>

          <ol className="space-y-2 text-sm text-muted-foreground">
            <li>1. Open the Concordium wallet extension.</li>
            <li>2. Click the button that opens the menu page.</li>
            <li>3. Click Network.</li>
            <li>4. Select {networkLabel}.</li>
            <li>5. Return to this tab.</li>
          </ol>

          <div className="grid gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-muted-foreground sm:grid-cols-2">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />
              Mainnet UI is blue
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Testnet UI is green
            </span>
          </div>

          <p className="rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-muted-foreground">
            {state === "waiting"
              ? "Listening for the network change… Keep this tab open."
              : state === "error"
                ? message
                : "Switch the network in the wallet. If the account disconnects, reconnect after switching."}
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={checkNow}>
              I&apos;ve switched
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
