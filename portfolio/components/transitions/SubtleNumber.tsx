"use client";

import { useEffect, useRef } from "react";

export function SubtleNumber({
  value,
  format = (input: number) => input.toLocaleString("en-US"),
  className = "",
}: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const number = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | null>(null);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = number.current;
    if (!el) return;
    const oldValue = previous.current;
    previous.current = value;
    const prev = oldValue === null ? "" : formatRef.current(oldValue);
    const str = formatRef.current(value);
    const sameLength = prev.length === str.length;

    el.style.setProperty("--subtle-dir", oldValue !== null && value < oldValue ? "-1" : "1");
    el.setAttribute("aria-label", str);
    el.classList.remove("is-animating");
    el.replaceChildren();

    [...str].forEach((char, index) => {
      if (sameLength && prev[index] === char) {
        el.appendChild(document.createTextNode(char));
        return;
      }
      const slot = document.createElement("span");
      slot.className = "t-subtle-slot";
      if (sameLength) {
        const old = document.createElement("span");
        old.className = "t-subtle-old";
        old.setAttribute("aria-hidden", "true");
        old.textContent = prev[index];
        slot.appendChild(old);
      }
      const fresh = document.createElement("span");
      fresh.className = "t-subtle-new";
      fresh.textContent = char;
      slot.appendChild(fresh);
      el.appendChild(slot);
    });

    void el.offsetHeight;
    el.classList.add("is-animating");
  }, [value]);

  return (
    <span ref={number} className={`t-subtle-number ${className}`} aria-label={format(value)}>
      {format(value)}
    </span>
  );
}
