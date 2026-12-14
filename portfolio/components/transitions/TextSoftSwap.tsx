"use client";

import { useEffect, useRef } from "react";
import { readMs } from "@/lib/motion";

export function TextSoftSwap({
  text,
  className = "",
  wrap = false,
}: {
  text: string;
  className?: string;
  wrap?: boolean;
}) {
  const el = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const previous = node.dataset.text ?? node.textContent ?? "";
    if (previous === text) {
      node.dataset.text = text;
      return;
    }
    node.dataset.text = text;
    if (timer.current) window.clearTimeout(timer.current);

    const out = document.createElement("span");
    out.className = "t-text-soft-old";
    out.setAttribute("aria-hidden", "true");
    out.textContent = previous;
    const incoming = document.createElement("span");
    incoming.className = "t-text-soft-new";
    incoming.textContent = text;

    const width0 = node.getBoundingClientRect().width;
    node.classList.remove("is-swapping");
    node.replaceChildren(out, incoming);
    const width1 = incoming.getBoundingClientRect().width;
    node.style.width = `${width0}px`;
    void node.offsetWidth;
    node.classList.add("is-swapping");
    node.style.width = `${width1}px`;

    timer.current = window.setTimeout(() => {
      node.classList.remove("is-swapping");
      node.style.removeProperty("width");
      node.textContent = text;
    }, Math.max(readMs("--text-soft-dur", 200), readMs("--text-soft-resize-dur", 240)) + 40);

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [text]);

  return (
    <span ref={el} className={`t-text-soft${wrap ? " is-wrap" : ""} ${className}`} data-text={text}>
      {text}
    </span>
  );
}
