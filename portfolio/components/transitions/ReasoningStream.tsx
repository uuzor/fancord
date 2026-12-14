"use client";

import { useEffect, useRef } from "react";
import { readMs, readToken } from "@/lib/motion";

export function ReasoningStream({
  lines,
  className = "",
}: {
  lines: React.ReactNode[];
  className?: string;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollEl = scroll.current;
    const textEl = text.current;
    if (!scrollEl || !textEl) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const clone = textEl.cloneNode(true) as HTMLDivElement;
    clone.setAttribute("aria-hidden", "true");
    scrollEl.appendChild(clone);

    let offset = 0;
    let timer = 0;
    let innerTimer = 0;
    let cancelled = false;

    const step = () => {
      if (cancelled) return;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        const lineHeight = parseFloat(getComputedStyle(textEl).lineHeight) || 18;
        const stepPx = lineHeight * readMs("--reason-lines", 2);
        const duration = readMs("--reason-step", 500);
        const ease = readToken("--reason-ease", "ease-out");
        offset += stepPx;
        scrollEl.style.transition = `transform ${duration}ms ${ease}`;
        scrollEl.style.transform = `translateY(-${offset}px)`;
        innerTimer = window.setTimeout(() => {
          if (cancelled) return;
          const copyHeight = textEl.offsetHeight;
          if (offset >= copyHeight) {
            offset -= copyHeight;
            scrollEl.style.transition = "none";
            scrollEl.style.transform = `translateY(-${offset}px)`;
            void scrollEl.offsetWidth;
          }
          step();
        }, duration + 30);
      }, readMs("--reason-hold", 840));
    };

    step();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(innerTimer);
      clone.remove();
    };
  }, [lines]);

  return (
    <div className={`t-reason ${className}`}>
      <div className="t-reason-viewport">
        <div ref={scroll} className="t-reason-scroll">
          <div ref={text} className="t-reason-text">
            {lines.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
