import { Link } from "@tanstack/react-router";
import PixelIcon from "./PixelIcon";
import { getClub } from "@/lib/clubs";
import { eventDay, eventMonth, priceFrom, upcomingEvents } from "@/lib/events";

export default function EventStrip() {
  const list = upcomingEvents()
    .filter((event) => !event.soldOut)
    .slice(0, 3);

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <PixelIcon name="ticket" size={14} className="text-primary" />
          On sale now
        </h2>
        <Link to="/events" className="text-xs font-semibold text-primary transition-opacity hover:opacity-80">
          All tickets
        </Link>
      </div>

      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {list.map((event) => {
          const club = getClub(event.clubId);
          return (
            <li key={event.id}>
              <Link
                to="/events"
                className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#101013] p-3 transition-colors hover:border-white/20"
              >
                <span className="grid w-11 shrink-0 place-items-center rounded-xl bg-white/[0.05] py-1.5 ring-1 ring-inset ring-white/[0.07]">
                  <span className="text-sm font-bold leading-none tabular-nums">{eventDay(event.date)}</span>
                  <span className="mt-1 text-[9px] font-semibold tracking-[0.1em] text-muted-foreground">
                    {eventMonth(event.date)}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold">{event.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {club?.name} · {event.city}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-semibold tabular-nums">
                    from £{priceFrom(event)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}