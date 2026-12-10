import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Rail from "@/components/fan/Rail";
import SignInPill from "@/components/fan/SignInPill";
import Composer from "@/components/fan/Composer";
import PostCard from "@/components/fan/PostCard";
import PixelIcon from "@/components/fan/PixelIcon";
import { categories, clubs } from "@/lib/clubs";
import { feedFor } from "@/lib/club-content";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/feed")({
  head: () => ({
    meta: [
      { title: "Fan feed · Encore" },
      {
        name: "description",
        content: "Everything the clubs you follow posted today: setlists, presale news, drops and meetups.",
      },
    ],
  }),
  component: FeedPage,
});

function FeedPage() {
  const [category, setCategory] = useState("all");
  const [posts, setPosts] = useState([]);

  const seedPosts = useMemo(() => {
    const grouped = clubs.map((club) =>
      feedFor(club)
        .slice(0, 2)
        .map((post) => ({ ...post, clubId: club.id, clubName: club.name, category: club.category }))
    );
    const merged = [];
    for (let index = 0; index < 2; index += 1) {
      grouped.forEach((list) => {
        if (list[index]) merged.push(list[index]);
      });
    }
    return merged;
  }, []);

  const addPost = (body) =>
    setPosts((prev) => [
      {
        id: `you-${Date.now()}`,
        author: "You",
        monogram: "YO",
        tint: "from-slate-400 to-slate-700",
        role: "Member",
        time: "now",
        body,
        likes: 0,
        comments: 0,
        media: null,
        pinned: false,
        mine: true,
      },
      ...prev,
    ]);

  const visible = [...posts, ...seedPosts].filter(
    (post) => category === "all" || post.mine || post.category === category
  );

  return (
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[72px_minmax(0,1fr)]">
      <Rail active="feed" />

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10">
        <SignInPill />

        <div className="mx-auto w-full max-w-3xl pt-12 md:pt-0">
          <section className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-[radial-gradient(120%_120%_at_8%_0%,rgba(124,92,255,0.30),rgba(17,17,22,0.88)_55%,rgba(10,10,12,0.96))] px-6 py-8 sm:px-8 sm:py-10">
            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground ring-1 ring-inset ring-white/10">
                <PixelIcon name="message" size={12} />
                Fan feed
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">What your clubs posted today</h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                Setlists, presale news, drops and meetups from every club in one timeline.
              </p>
            </div>
          </section>

          <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors",
                category === "all"
                  ? "bg-primary/15 text-foreground ring-primary/45"
                  : "bg-white/[0.05] text-muted-foreground ring-white/[0.07] hover:text-foreground"
              )}
            >
              <PixelIcon name="compass" size={13} />
              All clubs
            </button>
            {Object.entries(categories).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                aria-pressed={category === key}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium ring-1 ring-inset transition-colors",
                  category === key
                    ? "bg-primary/15 text-foreground ring-primary/45"
                    : "bg-white/[0.05] text-muted-foreground ring-white/[0.07] hover:text-foreground"
                )}
              >
                <PixelIcon name={meta.icon} size={13} />
                {meta.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            <Composer
              placeholder="Post to the fan network"
              scope="Everyone on Encore can see this"
              onPost={addPost}
            />
            {visible.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}