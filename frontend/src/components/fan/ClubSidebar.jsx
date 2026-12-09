import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import PixelIcon from "./PixelIcon";
import { formatCount } from "@/lib/clubs";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "#feed", icon: "message", label: "Feed" },
  { href: "#exclusive", icon: "lock", label: "Exclusive" },
  { href: "#tickets", icon: "ticket", label: "Tickets" },
  { href: "#rewards", icon: "gift", label: "Rewards" },
  { href: "#discussions", icon: "user", label: "Discussions" },
];

export default function ClubSidebar({ club }) {
  return (
    <aside className="no-scrollbar sticky top-0 hidden h-dvh overflow-y-auto border-r border-white/[0.06] bg-[#0a0a0d] px-3 py-4 lg:block">
      <div className="flex min-h-full flex-col gap-6">
        <a href="#top" className="flex items-center gap-3 rounded-xl px-1">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-[11px] font-bold text-white ring-1 ring-inset ring-white/15",
              club.tint
            )}
          >
            {club.monogram}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold">{club.name}</span>
            <span className="block text-xs tabular-nums text-muted-foreground">{formatCount(club.members)} members</span>
          </span>
        </a>

        <nav>
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/60">Everyone</p>
          <a
            href="#top"
            className="mt-2 flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-2 py-2 text-sm font-medium ring-1 ring-inset ring-primary/30"
          >
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-md bg-gradient-to-br text-[8px] font-bold text-white ring-1 ring-inset ring-white/15",
                club.tint
              )}
            >
              {club.monogram}
            </span>
            <span className="truncate">{club.name}</span>
          </a>

          <ul className="mt-1 space-y-0.5">
            {SECTIONS.map((section) => (
              <li key={section.href}>
                <a
                  href={section.href}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
                >
                  <span className="grid size-5 shrink-0 place-items-center rounded-md bg-white/[0.05] text-muted-foreground ring-1 ring-inset ring-white/10">
                    <PixelIcon name={section.icon} size={11} />
                  </span>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/60">Members only</p>
          <div className="mt-2 flex items-center gap-2.5 px-2 py-1.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-white/[0.05] text-muted-foreground ring-1 ring-inset ring-white/10">
              <Lock className="size-3" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">3 locked drops</span>
              <span className="block truncate text-[11px] text-muted-foreground">From £{club.price} a month</span>
            </span>
          </div>
        </div>

        <div className="mt-auto space-y-0.5">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
          >
            <PixelIcon name="compass" size={13} />
            Explore clubs
          </Link>
          <Link
            to="/events"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
          >
            <PixelIcon name="ticket" size={13} />
            All tickets
          </Link>
        </div>
      </div>
    </aside>
  );
}