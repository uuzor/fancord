"use client";

import { useEffect, useRef } from "react";

export function NumberPopIn({
  value,
  className = "",
  format = (input: number) => input.toLocaleString("en-US"),
}: {
  value: number;
  className?: string;
  format?: (value: number) => string;
}) {
  const group = useRef<HTMLSpanElement>(null);
  const current = useRef("");
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = group.current;
    if (!el) return;
    const next = formatRef.current(value);
    const previous = current.current;

    let same = 0;
    while (same < previous.length && same < next.length && previous[same] === next[same]) {
      same += 1;
    }

    el.classList.remove("is-animating");
    el.replaceChildren();

    [...next].forEach((char, index) => {
      const fresh = document.createElement("span");
      fresh.className = "t-digit";
      fresh.textContent = char;
      if (index < same || !/\d/.test(char)) {
        fresh.dataset.same = "";
        el.appendChild(fresh);
        return;
      }
      const slot = document.createElement("span");
      slot.className = "t-digit-slot";
      const fromEnd = next.length - 1 - index;
      if (fromEnd === 1) slot.dataset.stagger = "1";
      else if (fromEnd === 0) slot.dataset.stagger = "2";
      const oldChar = previous[previous.length - (next.length - index)];
      if (oldChar && /\d/.test(oldChar)) {
        const old = document.createElement("span");
        old.className = "t-digit-old";
        old.setAttribute("aria-hidden", "true");
        old.textContent = oldChar;
        slot.appendChild(old);
      }
      slot.appendChild(fresh);
      el.appendChild(slot);
    });

    current.current = next;
    el.setAttribute("aria-label", next);
    void el.offsetHeight;
    el.classList.add("is-animating");
  }, [value]);

  return (
    <span ref={group} className={`t-digit-group ${className}`} aria-label={format(value)}>
      {format(value)}
    </span>
  );
}
