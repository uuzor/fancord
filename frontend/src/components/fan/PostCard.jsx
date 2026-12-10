import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/clubs";

const ROLE_STYLES = {
  Club: "bg-primary/15 text-primary ring-primary/25",
  Moderator: "bg-[#6d8cff]/15 text-[#9db2ff] ring-[#6d8cff]/25",
  Superfan: "bg-amber-400/15 text-amber-300 ring-amber-400/25",
  Member: "bg-white/[0.06] text-muted-foreground ring-white/10",
};

export default function PostCard({ post }) {
  const [liked, setLiked] = useState(false);
  const likes = post.likes + (liked ? 1 : 0);

  return (
    <article className="rounded-2xl border border-white/[0.07] bg-[#101013] p-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-[30%] bg-gradient-to-br text-[11px] font-bold text-white ring-1 ring-inset ring-white/15",
            post.tint
          )}
        >
          {post.monogram}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="max-w-[60%] truncate text-sm font-semibold">{post.author}</span>
            {post.verified && <BadgeCheck className="size-3.5 shrink-0 text-[#6d8cff]" strokeWidth={2.5} />}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ring-1 ring-inset",
                ROLE_STYLES[post.role] ?? ROLE_STYLES.Member
              )}
            >
              {post.role}
            </span>
            <span className="text-[11px] text-muted-foreground">{post.time}</span>
            {post.pinned ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <PixelIcon name="pin" size={11} />
                Pinned
              </span>
            ) : null}
          </div>
          {post.clubName ? (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              in{" "}
              <Link
                to="/club/$clubId"
                params={{ clubId: post.clubId }}
                className="font-medium text-foreground/80 transition-colors hover:text-primary"
              >
                {post.clubName}
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-foreground/90">{post.body}</p>

      {post.media === "audio" ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-inset ring-white/[0.07]">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
            <PixelIcon name="play" size={12} />
          </span>
          <span className="truncate text-xs text-muted-foreground">Audio clip, members only</span>
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-4 border-t border-white/[0.06] pt-3 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => setLiked((prev) => !prev)}
          aria-pressed={liked}
          aria-label="Like this post"
          className={cn("inline-flex items-center gap-1.5 transition-colors hover:text-foreground", liked && "text-primary")}
        >
          <PixelIcon name="heart" size={13} />
          <span className="tabular-nums">{formatCount(likes)}</span>
        </button>
        <span className="inline-flex items-center gap-1.5">
          <PixelIcon name="message" size={13} />
          <span className="tabular-nums">{post.comments}</span>
        </span>
      </div>
    </article>
  );
}