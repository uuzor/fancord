"use client";

import { useEffect, useRef } from "react";
import { useInView } from "@/lib/hooks";

export function TextsReveal({
  lines,
  className = "",
  as: Tag = "div",
}: {
  lines: React.ReactNode[];
  className?: string;
  as?: "div" | "h2" | "h1" | "p";
}) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  const node = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = node.current;
    if (!el) return;
    if (inView) {
      el.classList.remove("is-hiding");
      el.classList.remove("is-shown");
      void el.offsetHeight;
      el.classList.add("is-shown");
    }
  }, [inView]);

  return (
    <Tag
      ref={(el: HTMLDivElement | null) => {
        node.current = el;
        ref.current = el;
      }}
      className={`t-stagger ${className}`}
    >
      {lines.map((line, index) => (
        <span key={index} className={`t-stagger-line t-stagger-line--${index + 1}`}>
          {line}
        </span>
      ))}
    </Tag>
  );
}
