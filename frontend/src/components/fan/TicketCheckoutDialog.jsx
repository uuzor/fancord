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
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { formatEventDate, formatEventTime } from "@/lib/events";

export default function TicketCheckoutDialog({ event, onClose }) {
  const [tierId, setTierId] = useState(event.tiers[0].id);
  const [quantity, setQuantity] = useState(2);
  const [reference, setReference] = useState("");

  const tier = event.tiers.find((item) => item.id === tierId) ?? event.tiers[0];
  const total = tier.price * quantity;
  const done = Boolean(reference);

  const confirm = () => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    setReference(`ENC-${code}`);
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>You're going</DialogTitle>
              <DialogDescription>
                {event.title} at {event.venue}, {event.city}.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-2xl border border-primary/30 bg-[radial-gradient(130%_130%_at_0%_0%,rgba(124,92,255,0.28),rgba(17,17,22,0.95)_62%)] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Ticket reference</p>
              <p className="mt-1 font-mono text-lg font-semibold tracking-wide">{reference}</p>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">When</dt>
                  <dd className="tabular-nums">
                    {formatEventDate(event.date)}, {formatEventTime(event.date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Tier</dt>
                  <dd>
                    {tier.name} × {quantity}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="font-semibold tabular-nums">£{total}</dd>
                </div>
              </dl>
            </div>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Demo checkout: no card was charged and no ticket was issued.
            </p>

            <DialogFooter>
              <Button type="button" onClick={onClose} className="h-10 w-full rounded-xl sm:w-auto">
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{event.title}</DialogTitle>
              <DialogDescription>
                {event.venue}, {event.city} · {formatEventDate(event.date)} at {formatEventTime(event.date)}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              {event.tiers.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTierId(option.id)}
                  aria-pressed={tierId === option.id}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left ring-1 ring-inset transition-colors",
                    tierId === option.id
                      ? "bg-primary/15 ring-primary/40"
                      : "bg-white/[0.03] ring-white/10 hover:bg-white/[0.06]"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{option.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{option.note}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">£{option.price}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-white/10">
              <span className="text-sm font-medium">Tickets</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  aria-label="One fewer ticket"
                  className="grid size-8 place-items-center rounded-lg bg-white/[0.06] ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/10"
                >
                  <span className="text-sm font-semibold">-</span>
                </button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((value) => Math.min(6, value + 1))}
                  aria-label="One more ticket"
                  className="grid size-8 place-items-center rounded-lg bg-white/[0.06] ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/10"
                >
                  <span className="text-sm font-semibold">+</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="text-lg font-semibold tabular-nums">£{total}</span>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" onClick={onClose} className="h-10 rounded-xl">
                Cancel
              </Button>
              <Button type="button" onClick={confirm} className="h-10 gap-2 rounded-xl">
                <PixelIcon name="ticket" size={13} />
                Confirm order
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}