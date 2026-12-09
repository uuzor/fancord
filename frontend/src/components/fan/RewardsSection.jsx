import { useState } from "react";
import SectionHeading from "./SectionHeading";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/clubs";
import { nextRewardTier, rewardTiers, rewardsFor } from "@/lib/club-content";

export default function RewardsSection({ club }) {
  const items = rewardsFor(club);
  const [balance, setBalance] = useState(club.points);
  const [claimed, setClaimed] = useState([]);
  const next = nextRewardTier(balance);
  const progress = next ? Math.min(100, Math.round((balance / next.points) * 100)) : 100;

  const redeem = (item) => {
    setBalance((value) => value - item.cost);
    setClaimed((prev) => [...prev, item.id]);
  };

  return (
    <section id="rewards" className="scroll-mt-16">
      <SectionHeading icon="gift" title="Fan rewards" meta={`${formatCount(balance)} pts`} />

      <div className="mt-3 rounded-2xl border border-white/[0.07] bg-[#101013] p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Your points</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{formatCount(balance)}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            {next ? `${formatCount(next.points - balance)} pts to ${next.name}` : "Top tier unlocked"}
          </p>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-indigo-400 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5">
          {rewardTiers.map((tier) => (
            <li
              key={tier.name}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset",
                balance >= tier.points
                  ? "bg-primary/15 text-foreground ring-primary/35"
                  : "bg-white/[0.04] text-muted-foreground ring-white/[0.07]"
              )}
            >
              {tier.name} · {formatCount(tier.points)}
            </li>
          ))}
        </ul>
      </div>

      <ul className="mt-2.5 space-y-2">
        {items.map((item) => {
          const isClaimed = claimed.includes(item.id);
          const canClaim = balance >= item.cost && !isClaimed;

          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#101013] p-4"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-muted-foreground ring-1 ring-inset ring-white/[0.07]">
                <PixelIcon name="gem" size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                  {formatCount(item.cost)} pts
                </span>
                {isClaimed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                    <PixelIcon name="check" size={10} />
                    Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canClaim}
                    onClick={() => redeem(item)}
                    className={cn(
                      "h-8 rounded-lg px-3 text-[11px] font-semibold ring-1 ring-inset transition-colors",
                      canClaim
                        ? "bg-primary text-primary-foreground ring-primary hover:opacity-90"
                        : "bg-white/[0.04] text-muted-foreground ring-white/10"
                    )}
                  >
                    {canClaim ? "Redeem" : `${formatCount(item.cost - balance)} to go`}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}