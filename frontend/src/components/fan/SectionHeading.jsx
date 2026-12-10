import PixelIcon from "./PixelIcon";

export default function SectionHeading({ icon, title, meta, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-muted-foreground ring-1 ring-inset ring-white/[0.07]">
          <PixelIcon name={icon} size={15} />
        </span>
        <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
        {meta ? <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{meta}</span> : null}
      </div>
      {action}
    </div>
  );
}