"use client";

import { useRef } from "react";

export function TiltCard({
  children,
  className = "",
  max = 10,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  const reset = () => {
    const cardEl = card.current;
    if (!cardEl) return;
    outer.current?.classList.remove("is-hover");
    cardEl.classList.remove("is-tilting");
    cardEl.style.setProperty("--tilt-rx", "0deg");
    cardEl.style.setProperty("--tilt-ry", "0deg");
  };

  const track = (event: React.PointerEvent) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = outer.current;
    const cardEl = card.current;
    if (!el || !cardEl) return;
    const rect = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    el.classList.add("is-hover");
    cardEl.classList.add("is-tilting");
    cardEl.style.setProperty("--tilt-ry", `${((px - 0.5) * max).toFixed(2)}deg`);
    cardEl.style.setProperty("--tilt-rx", `${((0.5 - py) * max).toFixed(2)}deg`);
    cardEl.style.setProperty("--tilt-gx", `${(px * 100).toFixed(1)}%`);
    cardEl.style.setProperty("--tilt-gy", `${(py * 100).toFixed(1)}%`);
  };

  return (
    <div
      ref={outer}
      className={`t-tilt ${className}`}
      onPointerDown={(event) => {
        if (event.pointerType !== "mouse") {
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Best-effort capture for touch tilt.
          }
        }
      }}
      onPointerMove={track}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") reset();
      }}
    >
      <div ref={card} className="t-tilt-card">
        {children}
        <div className="t-tilt-glare" />
      </div>
    </div>
  );
}
