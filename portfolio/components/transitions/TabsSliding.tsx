"use client";

import { useEffect, useRef } from "react";

export function TabsSliding<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const first = useRef(true);

  useEffect(() => {
    const moveTo = (animate: boolean) => {
      const tab = tabs.current[value];
      const pillEl = pill.current;
      if (!tab || !pillEl) return;
      if (!animate) {
        const previous = pillEl.style.transition;
        pillEl.style.transition = "none";
        pillEl.style.transform = `translateX(${tab.offsetLeft}px)`;
        pillEl.style.width = `${tab.offsetWidth}px`;
        void pillEl.offsetWidth;
        pillEl.style.transition = previous;
      } else {
        pillEl.style.transform = `translateX(${tab.offsetLeft}px)`;
        pillEl.style.width = `${tab.offsetWidth}px`;
      }
    };

    const frame = requestAnimationFrame(() => {
      moveTo(!first.current);
      first.current = false;
    });
    const onResize = () => moveTo(false);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [value]);

  return (
    <div ref={bar} className={`t-tabs ${className}`} role="tablist">
      <span ref={pill} className="t-tabs-pill" aria-hidden="true" />
      {items.map((item) => (
        <button
          key={item.value}
          ref={(node) => {
            tabs.current[item.value] = node;
          }}
          type="button"
          className="t-tab"
          role="tab"
          aria-selected={item.value === value}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
