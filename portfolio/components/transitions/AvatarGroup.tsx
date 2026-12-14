"use client";

import { useEffect, useRef } from "react";
import { readMs, readToken } from "@/lib/motion";

export type AvatarItem = {
  initials: string;
  color: string;
};

export function AvatarGroup({
  items,
  className = "",
}: {
  items: AvatarItem[];
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const avatars = useRef<HTMLButtonElement[]>([]);

  useEffect(() => {
    const group = root.current;
    if (!group) return;
    const nodes = avatars.current.filter(Boolean);
    const lift = parseFloat(readToken("--avatar-lift", "-4"));
    const falloff = parseFloat(readToken("--avatar-falloff", "0.45"));
    const scale = parseFloat(readToken("--avatar-scale", "1.05"));
    const easeIn = readToken("--avatar-ease-in", "cubic-bezier(0.22, 1, 0.36, 1)");
    const easeOut = readToken("--avatar-ease-out", "cubic-bezier(0.34, 3.85, 0.64, 1)");

    const setShifts = (active: number | null, phase: "in" | "out") => {
      const timing = phase === "out" ? easeOut : easeIn;
      nodes.forEach((el, index) => {
        el.style.transitionTimingFunction = timing;
        if (active === null) {
          el.style.setProperty("--shift", "0px");
          el.style.setProperty("--scale-active", "1");
          return;
        }
        const distance = Math.abs(index - active);
        el.style.setProperty("--shift", `${(lift * Math.pow(falloff, distance)).toFixed(3)}px`);
        el.style.setProperty("--scale-active", index === active ? String(scale) : "1");
      });
    };

    const handlers = nodes.map((el, index) => {
      const enter = () => setShifts(index, "in");
      el.addEventListener("mouseenter", enter);
      return () => el.removeEventListener("mouseenter", enter);
    });
    const leave = () => setShifts(null, "out");
    group.addEventListener("mouseleave", leave);

    return () => {
      handlers.forEach((off) => off());
      group.removeEventListener("mouseleave", leave);
    };
  }, [items.length]);

  return (
    <div ref={root} className={`t-avatar-group avatar-group ${className}`}>
      {items.map((item, index) => (
        <button
          key={`${item.initials}-${index}`}
          ref={(node) => {
            if (node) avatars.current[index] = node;
          }}
          type="button"
          className="t-avatar avatar"
          style={
            {
              "--avatar-bg": item.color,
              "--avatar-fg": "#fff",
            } as React.CSSProperties
          }
          aria-label={item.initials}
        >
          {item.initials}
        </button>
      ))}
    </div>
  );
}
