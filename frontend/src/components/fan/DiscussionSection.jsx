import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import SectionHeading from "./SectionHeading";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";
import { discussionsFor } from "@/lib/club-content";

export default function DiscussionSection({ club }) {
  const [threads, setThreads] = useState(() => discussionsFor(club));
  const [expanded, setExpanded] = useState(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const nextTitle = title.trim();
    if (!nextTitle) return;
    setThreads((prev) => [
      {
        id: `new-${Date.now()}`,
        title: nextTitle,
        tag: "New",
        author: "You",
        replies: 0,
        lastActive: "now",
        preview: body.trim() ? [body.trim()] : [],
      },
      ...prev,
    ]);
    setTitle("");
    setBody("");
    setOpen(false);
  };

  return (
    <section id="discussions" className="scroll-mt-16">
      <SectionHeading
        icon="user"
        title="Discussions"
        meta={`${threads.length} threads`}
        action={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setOpen(true)}
            className="h-8 gap-1.5 rounded-full px-3 text-xs font-semibold"
          >
            <PixelIcon name="plus" size={10} />
            Start a discussion
          </Button>
        }
      />

      <ul className="mt-3 space-y-2">
        {threads.map((thread) => (
          <li key={thread.id} className="rounded-2xl border border-white/[0.07] bg-[#101013]">
            <button
              type="button"
              onClick={() => setExpanded((prev) => (prev === thread.id ? null : thread.id))}
              aria-expanded={expanded === thread.id}
              className="flex w-full items-start gap-3 p-4 text-left"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-muted-foreground ring-1 ring-inset ring-white/[0.07]">
                <PixelIcon name="message" size={13} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-sm font-semibold">{thread.title}</span>
                  <span className="rounded-full bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground ring-1 ring-inset ring-white/[0.07]">
                    {thread.tag}
                  </span>
                </span>
                <span className="mt-1 block text-[11px] text-muted-foreground">
                  {thread.author} · {thread.replies} replies · {thread.lastActive}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
                  expanded === thread.id && "rotate-180"
                )}
              />
            </button>

            {expanded === thread.id ? (
              <div className="space-y-1.5 border-t border-white/[0.06] px-4 py-3">
                {thread.preview.map((line) => (
                  <p key={line} className="text-xs leading-relaxed text-muted-foreground">
                    {line}
                  </p>
                ))}
                <p className="pt-1 text-[11px] text-muted-foreground/70">
                  The full thread and replies open for members.
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Start a discussion</DialogTitle>
              <DialogDescription>Everyone in {club.name} can read and reply.</DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-2">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Title"
                aria-label="Discussion title"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/60"
              />
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={3}
                placeholder="Say a bit more"
                aria-label="Discussion body"
                className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/60"
              />
            </div>
            <DialogFooter className="mt-4 gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-10 rounded-xl">
                Cancel
              </Button>
              <Button type="submit" disabled={!title.trim()} className="h-10 rounded-xl">
                Post thread
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}