import { useState } from "react";
import { BadgeCheck, ChevronDown } from "lucide-react";
import { Image } from "@/components/ui/image";
import { CLUB_BANNER } from "@/lib/brand";
import { formatCount } from "@/lib/clubs";
import { cn } from "@/lib/utils";

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export default function ClubHeader({ club }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <header id="top">
      <div className="relative h-40 w-full overflow-hidden sm:h-56 lg:h-[280px]">
        <Image src={CLUB_BANNER} alt="" className="h-full w-full opacity-90" fittingType="fill" />
        <div className={cn("absolute inset-0 bg-gradient-to-br opacity-40 mix-blend-color", club.tint)} />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
      </div>

      <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 sm:px-6 lg:px-8">
        <div className="relative -mt-14 flex flex-col gap-4 sm:-mt-16">
          <div className="flex flex-wrap items-end gap-4">
            <span
              className={cn(
                "grid size-[92px] shrink-0 place-items-center rounded-[26px] bg-gradient-to-br text-2xl font-bold text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] ring-1 ring-white/20 sm:size-[112px] sm:text-3xl",
                club.tint
              )}
            >
              {club.monogram}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-3xl font-bold tracking-[-0.03em] sm:text-4xl">{club.name}</h1>
                {club.verified && <BadgeCheck className="size-5 shrink-0 text-[#6d8cff]" strokeWidth={2.5} />}
              </div>
              <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{formatCount(club.members)} members</span> ·{" "}
                <span className="font-semibold text-foreground">from £{club.price}/mo</span> · {club.city}
              </p>
            </div>

            <a
              href={`https://x.com/${club.handle.replace("@", "")}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`${club.name} on X`}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-muted-foreground transition-colors hover:text-foreground"
            >
              <XLogo />
            </a>
          </div>

          <div className="max-w-3xl">
            <p className="text-sm font-semibold">Welcome to {club.name}</p>
            <p className={cn("mt-1 text-sm leading-relaxed text-muted-foreground", !expanded && "line-clamp-2")}>
              {club.description}
            </p>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-primary transition-opacity hover:opacity-80"
            >
              {expanded ? "Read less" : "Read more"}
              <ChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}