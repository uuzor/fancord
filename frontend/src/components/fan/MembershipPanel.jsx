import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWallet } from "@/lib/WalletContext";
import { membershipTiers } from "@/lib/clubs";
import { cn } from "@/lib/utils";
import PixelIcon from "./PixelIcon";

export default function MembershipPanel({ club }) {
  const { shortAccount, isConnected, isLoading, isConnecting, error, connect } = useWallet();
  const tiers = membershipTiers(club);
  const [tierId, setTierId] = useState(tiers[0].id);
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  const signedIn = isConnected && !isLoading;
  const tier = tiers.find((item) => item.id === tierId) ?? tiers[0];
  const label = shortAccount;

  return (
    <aside id="membership" className="scroll-mt-16 lg:sticky lg:top-6">
      <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-[radial-gradient(130%_130%_at_0%_0%,rgba(124,92,255,0.32),rgba(17,17,22,0.95)_62%)] p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary ring-1 ring-inset ring-primary/25">
            <PixelIcon name="crown" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">Membership</h2>
            <p className="text-xs text-muted-foreground">Cancel any time, keep your points</p>
          </div>
        </div>

        {joined ? (
          <div className="mt-4 rounded-xl bg-black/30 p-3 ring-1 ring-inset ring-white/10">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <PixelIcon name="check" size={14} className="text-emerald-400" />
              You're a {tier.name} member
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Everything in the club is unlocked, and presale codes reach you 48 hours early.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-1.5">
            {tiers.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTierId(item.id)}
                aria-pressed={tierId === item.id}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left ring-1 ring-inset transition-colors",
                  tierId === item.id
                    ? "bg-primary/15 ring-primary/40"
                    : "bg-black/25 ring-white/10 hover:bg-black/40"
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{item.perks.length} perks</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  £{item.price}
                  <span className="text-[11px] font-normal text-muted-foreground">/mo</span>
                </span>
              </button>
            ))}
          </div>
        )}

        <ul className="mt-4 space-y-1.5">
          {tier.perks.map((perk) => (
            <li key={perk} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <PixelIcon name="check" size={12} className="mt-0.5 shrink-0 text-primary" />
              {perk}
            </li>
          ))}
        </ul>

        {joined ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setJoined(false)}
            className="mt-4 h-11 w-full rounded-xl text-sm font-semibold ring-1 ring-inset ring-white/10"
          >
            Cancel membership
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => (signedIn ? setOpen(true) : connect())}
            disabled={isConnecting}
            className="mt-4 h-11 w-full gap-2 rounded-xl text-sm font-semibold"
          >
            <PixelIcon name="crown" size={14} />
            {signedIn ? `Join for £${tier.price}/mo` : isConnecting ? "Waiting for wallet…" : "Connect wallet to join"}
          </Button>
        )}

        {!signedIn && error ? (
          <p className="mt-2 rounded-lg bg-red-500/10 px-2 py-1.5 text-center text-[10px] leading-relaxed text-red-200 ring-1 ring-inset ring-red-400/20">
            {error}
          </p>
        ) : null}

        <p className="mt-3 truncate text-center text-[11px] text-muted-foreground">
          {signedIn ? `Wallet ${label}` : "Billed monthly, cancel any time"}
        </p>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Join {club.name}</DialogTitle>
            <DialogDescription>
              {tier.name} membership, billed monthly. You can cancel from this panel at any time.
            </DialogDescription>
          </DialogHeader>
          <dl className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">Club</dt>
              <dd className="font-medium">{club.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">Tier</dt>
              <dd className="font-medium">{tier.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">Billed</dt>
              <dd className="font-medium tabular-nums">£{tier.price} per month</dd>
            </div>
          </dl>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-10 rounded-xl">
              Not now
            </Button>
            <Button
              type="button"
              onClick={() => {
                setJoined(true);
                setOpen(false);
              }}
              className="h-10 rounded-xl"
            >
              Confirm membership
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}