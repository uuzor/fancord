import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";

export default function ExclusiveCard({ item, price }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101013]">
      <div className={cn("relative grid h-28 place-items-center bg-gradient-to-br", item.tint)}>
        <span className="grid size-11 place-items-center rounded-2xl bg-black/30 text-white ring-1 ring-inset ring-white/25">
          <PixelIcon name={item.icon} size={18} />
        </span>
        <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/85 ring-1 ring-inset ring-white/20">
          {item.kind}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white/85 ring-1 ring-inset ring-white/20">
          {item.meta}
        </span>

        {item.locked ? (
          <a
            href="#membership"
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/65 backdrop-blur-[2px] transition-colors hover:bg-black/55"
          >
            <span className="grid size-8 place-items-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/25">
              <PixelIcon name="lock" size={13} />
            </span>
            <span className="text-[11px] font-semibold text-white">Members only</span>
            <span className="text-[10px] text-white/70">Unlock from £{price}/mo</span>
          </a>
        ) : null}
      </div>

      <div className="p-4">
        <h3 className="text-sm font-semibold leading-snug">{item.title}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
      </div>
    </article>
  );
}