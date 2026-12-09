import { Button } from "@/components/ui/button";
import PixelIcon from "./PixelIcon";
import { eventDay, eventMonth, formatEventDate, formatEventTime, priceFrom, ticketsLeft } from "@/lib/events";

export default function EventRow({ event, onSelect }) {
  return (
    <article className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#101013] p-4 transition-colors hover:border-white/20">
      <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-white/[0.05] py-2 ring-1 ring-inset ring-white/[0.07]">
        <span className="text-lg font-bold leading-none tabular-nums">{eventDay(event.date)}</span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground">
          {eventMonth(event.date)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold">{event.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <PixelIcon name="pin" size={11} />
          <span className="truncate">
            {event.venue}, {event.city}
          </span>
        </p>
        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
          {formatEventDate(event.date)} · {formatEventTime(event.date)} · from £{priceFrom(event)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {event.soldOut ? (
          <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground ring-1 ring-inset ring-white/10">
            Sold out
          </span>
        ) : (
          <span className="hidden text-[11px] tabular-nums text-muted-foreground sm:block">{ticketsLeft(event)} left</span>
        )}
        <Button
          type="button"
          size="sm"
          disabled={event.soldOut}
          onClick={() => onSelect(event)}
          className="h-9 rounded-xl px-4 text-xs font-semibold"
        >
          Tickets
        </Button>
      </div>
    </article>
  );
}