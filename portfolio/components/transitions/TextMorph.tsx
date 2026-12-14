"use client";

import { useEffect, useRef } from "react";
import { readMs } from "@/lib/motion";

export function TextMorph({
  text,
  className = "",
}: {
  text: string;
  className?: string;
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

    let a = 0;
    while (a < previous.length && a < text.length && previous[a] === text[a]) a += 1;
    let b = 0;
    while (
      b < previous.length - a &&
      b < text.length - a &&
      previous[previous.length - 1 - b] === text[text.length - 1 - b]
    ) {
      b += 1;
    }

    const swap = document.createElement("span");
    swap.className = "t-text-morph-swap";
    const out = document.createElement("span");
    out.className = "t-text-morph-old";
    out.setAttribute("aria-hidden", "true");
    out.textContent = previous.slice(a, previous.length - b);
    const incoming = document.createElement("span");
    incoming.className = "t-text-morph-new";
    incoming.textContent = text.slice(a, text.length - b);
    swap.append(out, incoming);

    node.textContent = "";
    node.append(text.slice(0, a), swap, text.slice(text.length - b));
    swap.style.width = `${out.getBoundingClientRect().width}px`;
    void swap.offsetWidth;
    swap.classList.add("is-morphing");
    swap.style.width = `${incoming.getBoundingClientRect().width}px`;

    timer.current = window.setTimeout(() => {
      node.textContent = text;
    }, Math.max(readMs("--text-morph-dur", 180), readMs("--text-morph-resize-dur", 240)) + 40);

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [text]);

  return (
    <span ref={el} className={`t-text-morph ${className}`} data-text={text}>
      {text}
    </span>
  );
}
