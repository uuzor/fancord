import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Rail from "@/components/fan/Rail";
import SignInPill from "@/components/fan/SignInPill";
import EventCard from "@/components/fan/EventCard";
import TicketCheckoutDialog from "@/components/fan/TicketCheckoutDialog";
import PixelIcon from "@/components/fan/PixelIcon";
import { getClub } from "@/lib/clubs";
import { upcomingEvents } from "@/lib/events";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title: "Tickets on sale · Encore" },
      {
        name: "description",
        content: "Every date on sale across the clubs you follow. Members get the presale window, everyone gets the ticket.",
      },
    ],
  }),
  component: EventsPage,
});

function EventsPage() {
  const list = upcomingEvents();
  const [city, setCity] = useState("all");
  const [active, setActive] = useState(null);

  const cities = Array.from(new Set(list.map((event) => event.city))).sort();
  const visible = city === "all" ? list : list.filter((event) => event.city === city);

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[72px_minmax(0,1fr)]">
      <Rail active="events" />

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10">
        <SignInPill />

        <div className="mx-auto w-full max-w-6xl pt-12 md:pt-0">
          <section className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-[radial-gradient(120%_120%_at_8%_0%,rgba(124,92,255,0.30),rgba(17,17,22,0.88)_55%,rgba(10,10,12,0.96))] px-6 py-10 sm:px-10 sm:py-12">
            <div className="relative max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground ring-1 ring-inset ring-white/10">
                <PixelIcon name="ticket" size={12} />
                Tickets
              </span>
              <h1 className="mt-4 text-4xl font-bold tracking-[-0.035em] sm:text-5xl">On sale now</h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Every date across the clubs. Members get the presale window 48 hours early, and fan points on every
                ticket.
              </p>
            </div>
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCity("all")}
                  aria-pressed={city === "all"}
                  className={cn(
                    "inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors",
                    city === "all"
                      ? "bg-primary/15 text-foreground ring-primary/45"
                      : "bg-white/[0.05] text-muted-foreground ring-white/[0.07] hover:text-foreground"
                  )}
                >
                  <PixelIcon name="pin" size={13} />
                  All cities
                  <span className="text-xs tabular-nums text-muted-foreground">{list.length}</span>
                </button>
                {cities.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setCity(name)}
                    aria-pressed={city === name}
                    className={cn(
                      "inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors",
                      city === name
                        ? "bg-primary/15 text-foreground ring-primary/45"
                        : "bg-white/[0.05] text-muted-foreground ring-white/[0.07] hover:text-foreground"
                    )}
                  >
                    {name}
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {list.filter((event) => event.city === name).length}
                    </span>
                  </button>
                ))}
              </div>
              <output className="text-sm tabular-nums text-muted-foreground">
                {visible.length} {visible.length === 1 ? "date" : "dates"}
              </output>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((event) => (
                <EventCard key={event.id} event={event} club={getClub(event.clubId)} onSelect={setActive} />
              ))}
            </div>
          </section>
        </div>
      </main>

      {active ? <TicketCheckoutDialog event={active} onClose={() => setActive(null)} /> : null}
    </div>
  );
}