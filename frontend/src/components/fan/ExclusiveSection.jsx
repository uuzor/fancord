import SectionHeading from "./SectionHeading";
import ExclusiveCard from "./ExclusiveCard";
import { exclusivesFor } from "@/lib/club-content";

export default function ExclusiveSection({ club }) {
  const items = exclusivesFor(club);
  const locked = items.filter((item) => item.locked).length;

  return (
    <section id="exclusive" className="scroll-mt-16">
      <SectionHeading icon="lock" title="Exclusive" meta={`${locked} locked`} />
      <p className="mt-1 text-xs text-muted-foreground">Drops, demos and codes. Members see everything.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <ExclusiveCard key={item.id} item={item} price={club.price} />
        ))}
      </div>
    </section>
  );
}