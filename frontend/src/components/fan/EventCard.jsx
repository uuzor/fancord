import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { eventDay, eventMonth, formatEventDate, formatEventTime, priceFrom, ticketsLeft } from "@/lib/events";

export default function EventCard({ event, club, onSelect }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-white/[0.07] bg-[#101013] p-4 transition-colors hover:border-white/20">
      <div className="flex items-start justify-between gap-3">
        <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-white/[0.05] py-2 ring-1 ring-inset ring-white/[0.07]">
          <span className="text-lg font-bold leading-none tabular-nums">{eventDay(event.date)}</span>
          <span className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground">
            {eventMonth(event.date)}
          </span>
        </div>
        <span className="rounded-full bg-white/[0.05] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground ring-1 ring-inset ring-white/[0.07]">
          {event.tag}
        </span>
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug tracking-tight">{event.title}</h3>

      {club ? (
        <Link
          to="/club/$clubId"
          params={{ clubId: club.id }}
          className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <span
            className={cn(
              "grid size-4 shrink-0 place-items-center rounded-[30%] bg-gradient-to-br text-[7px] font-bold text-white",
              club.tint
            )}
          >
            {club.monogram}
          </span>
          {club.name}
        </Link>
      ) : null}

      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <PixelIcon name="pin" size={11} />
        <span className="truncate">
          {event.venue}, {event.city}
        </span>
      </p>
      <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
        {formatEventDate(event.date)} · {formatEventTime(event.date)}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        <span className="text-sm font-semibold tabular-nums">from £{priceFrom(event)}</span>
        {event.soldOut ? (
          <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-inset ring-white/10">
            Sold out
          </span>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={() => onSelect(event)}
            className="h-9 rounded-xl px-4 text-xs font-semibold"
          >
            {ticketsLeft(event)} left
          </Button>
        )}
      </div>
    </article>
  );
}