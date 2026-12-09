import { useState } from "react";
import SectionHeading from "./SectionHeading";
import EventRow from "./EventRow";
import TicketCheckoutDialog from "./TicketCheckoutDialog";
import { eventsForClub } from "@/lib/events";

export default function TicketSection({ club }) {
  const list = eventsForClub(club.id);
  const [active, setActive] = useState(null);

  return (
    <section id="tickets" className="scroll-mt-16">
      <SectionHeading
        icon="ticket"
        title="Tickets"
        meta={list.length ? `${list.length} ${list.length === 1 ? "date" : "dates"}` : "No dates yet"}
      />

      <div className="mt-3 space-y-2.5">
        {list.length ? (
          list.map((event) => <EventRow key={event.id} event={event} onSelect={setActive} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-8 text-center">
            <p className="text-sm font-semibold">No dates announced</p>
            <p className="mt-1 text-xs text-muted-foreground">Members hear about the next run first.</p>
          </div>
        )}
      </div>

      {active ? <TicketCheckoutDialog event={active} onClose={() => setActive(null)} /> : null}
    </section>
  );
}