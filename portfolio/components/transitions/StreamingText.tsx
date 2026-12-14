"use client";

import { useEffect, useRef } from "react";
import { readMs } from "@/lib/motion";

export function StreamingText({
  text,
  replayKey = 0,
  className = "",
}: {
  text: string;
  replayKey?: number;
  className?: string;
}) {
  const block = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = block.current;
    if (!el) return;
    const words = text.trim().split(/\s+/);
    el.textContent = "";
    const spans = words.map((word, index) => {
      const span = document.createElement("span");
      span.className = "t-stream-w is-in";
      span.textContent = word;
      el.appendChild(span);
      if (index < words.length - 1) el.appendChild(document.createTextNode(" "));
      return span;
    });

    const gap = readMs("--stream-gap", 60);
    let cancelled = false;
    const timers: number[] = [];

    spans.forEach((span) => {
      span.style.transition = "none";
      span.classList.remove("is-in");
    });
    void el.offsetWidth;
    spans.forEach((span) => {
      span.style.transition = "";
    });

    const next = (index: number) => {
      if (cancelled || index >= spans.length) return;
      spans[index].classList.add("is-in");
      timers.push(window.setTimeout(() => next(index + 1), gap));
    };
    next(0);

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [text, replayKey]);

  return (
    <span ref={block} className={`t-stream ${className}`}>
      {text}
    </span>
  );
}
