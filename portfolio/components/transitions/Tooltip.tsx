"use client";

import { useEffect, useId, useRef } from "react";

export function Tooltip({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const group = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    const groupEl = group.current;
    const tipEl = tip.current;
    const textEl = text.current;
    if (!groupEl || !tipEl || !textEl) return;

    const triggerEl = groupEl.querySelector<HTMLElement>(".t-tt-trigger");
    if (!triggerEl) return;

    const hide = () => {
      tipEl.setAttribute("data-show", "false");
      tipEl.setAttribute("aria-hidden", "true");
    };

    const place = () => {
      const showing = tipEl.getAttribute("data-show") === "true";
      textEl.textContent = label;
      const styles = getComputedStyle(tipEl);
      const width = Math.ceil(
        textEl.scrollWidth +
          parseFloat(styles.paddingLeft) +
          parseFloat(styles.paddingRight),
      );
      const groupRect = groupEl.getBoundingClientRect();
      const triggerRect = triggerEl.getBoundingClientRect();
      const x = triggerRect.left - groupRect.left + triggerRect.width / 2 - width / 2;
      if (!showing) {
        tipEl.style.transition = "none";
        tipEl.style.width = `${width}px`;
        tipEl.style.setProperty("--tt-x", `${x}px`);
        void tipEl.offsetWidth;
        tipEl.style.transition = "";
      } else {
        tipEl.style.width = `${width}px`;
        tipEl.style.setProperty("--tt-x", `${x}px`);
      }
      tipEl.setAttribute("data-show", "true");
      tipEl.setAttribute("aria-hidden", "false");
    };

    triggerEl.addEventListener("pointerenter", place);
    triggerEl.addEventListener("focus", place);
    triggerEl.addEventListener("blur", hide);
    groupEl.addEventListener("pointerleave", hide);

    return () => {
      triggerEl.removeEventListener("pointerenter", place);
      triggerEl.removeEventListener("focus", place);
      triggerEl.removeEventListener("blur", hide);
      groupEl.removeEventListener("pointerleave", hide);
    };
  }, [label]);

  return (
    <span ref={group} className={`t-tt-group ${className}`}>
      <span className="t-tt-trigger" aria-describedby={id}>
        {children}
      </span>
      <span
        ref={tip}
        className="t-tt"
        id={id}
        role="tooltip"
        aria-hidden="true"
        data-show="false"
      >
        <span ref={text} className="t-tt-text" />
      </span>
    </span>
  );
}
