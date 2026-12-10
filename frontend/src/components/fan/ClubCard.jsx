import { Link } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { formatCount, perks } from "@/lib/clubs";
import { formatEventDate, getEvent } from "@/lib/events";

export default function ClubCard({ club }) {
  const next = getEvent(club.nextEventId);

  return (
    <Link
      to="/club/$clubId"
      params={{ clubId: club.id }}
      className="group flex flex-col rounded-2xl border border-white/[0.07] bg-[#101013] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[#141419]"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-[30%] bg-gradient-to-br text-sm font-bold text-white ring-1 ring-inset ring-white/15",
            club.tint
          )}
        >
          {club.monogram}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-[15px] font-semibold tracking-tight">{club.name}</h3>
            {club.verified && <BadgeCheck className="size-4 shrink-0 text-[#6d8cff]" strokeWidth={2.5} />}
          </div>
          <p className="mt-1 truncate text-xs tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground/85">{formatCount(club.members)} members</span> · from £{club.price}/mo
          </p>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{club.description}</p>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {club.perks.slice(0, 4).map((perk) => (
          <li
            key={perk}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/[0.05] px-2 py-1 text-[11px] font-medium ring-1 ring-inset ring-white/[0.07]"
          >
            <PixelIcon name={perks[perk].icon} size={12} className="text-muted-foreground" />
            <span className="truncate">{perks[perk].label}</span>
          </li>
        ))}
      </ul>

      {next ? (
        <div className="mt-auto flex items-center gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-muted-foreground">
          <PixelIcon name="calendar" size={12} />
          <span className="truncate">{next.title}</span>
          <span className="ml-auto shrink-0 tabular-nums text-foreground/70">{formatEventDate(next.date)}</span>
        </div>
      ) : null}
    </Link>
  );
}