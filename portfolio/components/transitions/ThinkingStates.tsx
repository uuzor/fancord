"use client";

import { useEffect, useRef } from "react";
import { readMs } from "@/lib/motion";

export function ThinkingStates({
  states,
  className = "",
}: {
  states: string[];
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = box.current;
    if (!root || states.length === 0) return;
    let live = root.querySelector<HTMLSpanElement>(".t-think-text");
    let index = 0;
    let swapTimer = 0;
    let cycleTimer = 0;
    let cancelled = false;

    if (!live) {
      live = document.createElement("span");
      live.className = "t-think-text";
      live.textContent = states[0];
      live.setAttribute("data-text", states[0]);
      root.appendChild(live);
    }

    const cycle = () => {
      if (cancelled) return;
      cycleTimer = window.setTimeout(() => {
        if (cancelled) return;
        const swap = readMs("--think-swap", 150);
        const gap = readMs("--think-gap", 50);
        const leaving = live;
        index = (index + 1) % states.length;
        leaving?.classList.add("is-exit");

        const next = document.createElement("span");
        next.className = "t-think-text is-enter-start";
        next.textContent = states[index];
        next.setAttribute("data-text", states[index]);
        root.appendChild(next);
        live = next;

        const release = () => {
          void next.offsetWidth;
          next.classList.remove("is-enter-start");
        };
        if (gap > 0) window.setTimeout(release, gap);
        else release();

        swapTimer = window.setTimeout(() => {
          leaving?.remove();
          cycle();
        }, swap + gap);
      }, readMs("--think-hold", 2000));
    };

    cycle();
    return () => {
      cancelled = true;
      window.clearTimeout(cycleTimer);
      window.clearTimeout(swapTimer);
    };
  }, [states]);

  return (
    <span ref={box} className={`t-think ${className}`} role="status" aria-live="polite">
      <span className="t-think-sizer" aria-hidden="true">
        {states.reduce((longest, current) => (current.length > longest.length ? current : longest), "")}
      </span>
    </span>
  );
}
