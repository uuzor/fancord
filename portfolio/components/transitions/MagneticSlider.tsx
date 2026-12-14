"use client";

import { useCallback, useEffect, useRef } from "react";
import { clamp, readMs } from "@/lib/motion";

export function MagneticSlider({
  stops,
  index,
  onChange,
  label = "Budget",
  className = "",
}: {
  stops: string[];
  index: number;
  onChange: (index: number) => void;
  label?: string;
  className?: string;
}) {
  const slider = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const last = stops.length - 1;

  const px = (name: string) => {
    const el = slider.current;
    if (!el) return 0;
    return parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  };

  const travel = () => {
    const el = slider.current;
    if (!el) return 0;
    return el.getBoundingClientRect().width - px("--mslider-thumb") - px("--mslider-inset") * 2;
  };

  const paint = useCallback(
    (ratio: number) => {
      const el = slider.current;
      if (!el) return;
      const width = el.getBoundingClientRect().width;
      const x = travel() * ratio;
      const center = px("--mslider-inset") + x + px("--mslider-thumb") / 2;
      el.style.setProperty("--x", `${x.toFixed(2)}px`);
      el.style.setProperty("--cut", `${(100 - (center / width) * 100).toFixed(2)}%`);
      el.classList.toggle("is-min", ratio <= 0.0005);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const commit = useCallback(
    (next: number) => {
      const bounded = clamp(next, 0, last);
      paint(bounded / last);
      onChange(bounded);
    },
    [last, onChange, paint],
  );

  useEffect(() => {
    paint(index / last);
    const onResize = () => paint(index / last);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [index, last, paint]);

  const ratioFrom = (clientX: number) => {
    const el = slider.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left - px("--mslider-inset") - px("--mslider-thumb") / 2;
    return clamp(x / travel(), 0, 1);
  };

  const release = (clientX: number) => {
    if (!dragging.current) return;
    dragging.current = false;
    const el = slider.current;
    if (!el) return;
    el.classList.remove("is-grabbed");
    el.classList.add("is-snapping");
    commit(Math.round(ratioFrom(clientX) * last));
    window.setTimeout(() => el.classList.remove("is-snapping"), readMs("--mslider-snap", 380) + 40);
  };

  return (
    <div
      ref={slider}
      className={`t-mslider ${className}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={stops.length}
      aria-valuenow={index + 1}
      aria-valuetext={stops[index]}
      onPointerDown={(event) => {
        dragging.current = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Capture is best-effort; the pointermove handlers still work.
        }
        event.currentTarget.classList.remove("is-snapping");
        event.currentTarget.classList.add("is-grabbed");
        paint(ratioFrom(event.clientX));
      }}
      onPointerMove={(event) => {
        if (dragging.current) paint(ratioFrom(event.clientX));
      }}
      onPointerUp={(event) => release(event.clientX)}
      onPointerCancel={(event) => release(event.clientX)}
      onKeyDown={(event) => {
        const step =
          event.key === "ArrowRight" || event.key === "ArrowUp"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowDown"
              ? -1
              : 0;
        if (!step) return;
        event.preventDefault();
        const el = slider.current;
        el?.classList.add("is-snapping");
        commit(index + step);
        window.setTimeout(() => el?.classList.remove("is-snapping"), 420);
      }}
    >
      <div className="t-mslider-track">
        <span className="t-mslider-dots" />
        <span className="t-mslider-fill" />
        <span className="t-mslider-dots t-mslider-dots--on" />
      </div>
      <span className="t-mslider-thumb" />
    </div>
  );
}
