import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import Rail from "@/components/fan/Rail";
import SignInPill from "@/components/fan/SignInPill";
import ClubCard from "@/components/fan/ClubCard";
import EventStrip from "@/components/fan/EventStrip";
import PixelIcon from "@/components/fan/PixelIcon";
import { Image } from "@/components/ui/image";
import { categories, clubs } from "@/lib/clubs";
import { HERO_MASCOTS } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Explore fan clubs · Encore" },
      {
        name: "description",
        content:
          "Fan clubs, memberships and tickets in one place. Join a club for presale access, exclusive drops and fan rewards.",
      },
    ],
  }),
  component: ExplorePage,
});

const SORTS = [
  { id: "top", label: "Top picks" },
  { id: "members", label: "Most members" },
  { id: "newest", label: "Newest" },
  { id: "price", label: "Lowest price" },
];

function ExplorePage() {
  const [sort, setSort] = useState("top");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts = useMemo(() => {
    const next = {};
    Object.keys(categories).forEach((category) => {
      next[category] = clubs.filter((club) => club.category === category).length;
    });
    return next;
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = clubs.filter((club) => {
      const matchesQuery =
        !q ||
        club.name.toLowerCase().includes(q) ||
        club.description.toLowerCase().includes(q) ||
        club.city.toLowerCase().includes(q) ||
        club.release.toLowerCase().includes(q);
      const matchesFilters = filters.every((category) => club.category === category);
      return matchesQuery && matchesFilters;
    });

    if (sort === "members") return [...list].sort((a, b) => b.members - a.members);
    if (sort === "newest") return [...list].sort((a, b) => b.since - a.since);
    if (sort === "price") return [...list].sort((a, b) => a.price - b.price);
    return list;
  }, [query, filters, sort]);

  const toggleFilter = (category) =>
    setFilters((prev) => (prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category]));

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[72px_minmax(0,1fr)]">
      <Rail active="explore" />

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10">
        <SignInPill />

        <div className="mx-auto w-full max-w-6xl pt-12 md:pt-0">
          <section className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-[radial-gradient(120%_120%_at_8%_0%,rgba(124,92,255,0.30),rgba(17,17,22,0.88)_55%,rgba(10,10,12,0.96))] px-6 py-10 sm:px-10 sm:py-14">
            <Image
              src={HERO_MASCOTS}
              alt=""
              className="pointer-events-none absolute -right-4 top-0 hidden h-full w-[46%] max-w-[360px] opacity-60 mix-blend-screen sm:block"
              fittingType="fill"
            />
            <div className="relative max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground ring-1 ring-inset ring-white/10">
                <PixelIcon name="sparkle" size={12} />
                Fan network
              </span>
              <h1 className="mt-4 text-4xl font-bold tracking-[-0.035em] sm:text-5xl">Closer to the artists you follow</h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Join a club for the presale, the unreleased demos and the people who care about the same records and
                shows. Memberships and tickets, in one place.
              </p>

              <div className="mt-6 flex items-center gap-3 rounded-full border border-white/10 bg-black/40 px-4 py-2.5 backdrop-blur transition-colors focus-within:border-primary/60">
                <PixelIcon name="search" size={15} className="text-muted-foreground" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search clubs, artists and teams"
                  aria-label="Search clubs, artists and teams"
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
                <kbd className="hidden shrink-0 rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">
                  Ctrl K
                </kbd>
              </div>
            </div>
          </section>

          <EventStrip />

          <section className="mt-8 sm:mt-10">
            <h2 className="sr-only">Fan clubs</h2>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-white/[0.07]">
                {SORTS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSort(option.id)}
                    aria-pressed={sort === option.id}
                    className={cn(
                      "relative min-h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors",
                      sort === option.id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {sort === option.id && (
                      <span className="absolute inset-0 rounded-full bg-primary/20 shadow-[0_0_20px_-6px_rgba(124,92,255,0.9)] ring-1 ring-inset ring-primary/40" />
                    )}
                    <span className="relative">{option.label}</span>
                  </button>
                ))}
              </div>
              <output className="text-sm tabular-nums text-muted-foreground">
                {results.length} {results.length === 1 ? "club" : "clubs"}
              </output>
            </div>

            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {Object.entries(categories).map(([category, meta]) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => toggleFilter(category)}
                  aria-pressed={filters.includes(category)}
                  className={cn(
                    "inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors",
                    filters.includes(category)
                      ? "bg-primary/15 text-foreground ring-primary/45"
                      : "bg-white/[0.05] text-muted-foreground ring-white/[0.07] hover:text-foreground"
                  )}
                >
                  <PixelIcon name={meta.icon} size={14} />
                  {meta.label}
                  <span className="text-xs tabular-nums text-muted-foreground">{counts[category]}</span>
                </button>
              ))}
            </div>
          </section>

          {results.length > 0 ? (
            <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((club) => (
                <ClubCard key={club.id} club={club} />
              ))}
            </section>
          ) : (
            <section className="mt-6 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center">
              <p className="text-base font-semibold">No clubs match that</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                Try a different name or city, or clear the filters you picked.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilters([]);
                }}
                className="mt-4 rounded-full bg-white/[0.06] px-4 py-2 text-sm font-semibold ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/10"
              >
                Clear search and filters
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}