"use client";

import { useEffect, useRef } from "react";
import { readMs, reflow } from "@/lib/motion";

export function TextStatesSwap({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(text);

  useEffect(() => {
    const el = ref.current;
    if (!el || current.current === text) return;
    current.current = text;
    const duration = readMs("--text-swap-dur", 150);
    el.classList.add("is-exit");
    const timer = window.setTimeout(() => {
      el.textContent = text;
      el.classList.remove("is-exit");
      el.classList.add("is-enter-start");
      reflow(el);
      el.classList.remove("is-enter-start");
    }, duration);
    return () => window.clearTimeout(timer);
  }, [text]);

  return (
    <span ref={ref} className={`t-text-swap ${className}`}>
      {text}
    </span>
  );
}
