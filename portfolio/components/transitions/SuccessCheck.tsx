"use client";

import { useEffect, useRef } from "react";
import { reflow } from "@/lib/motion";

export function SuccessCheck({
  show,
  className = "",
}: {
  show: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (show) {
      el.setAttribute("data-state", "out");
      reflow(el);
      el.setAttribute("data-state", "in");
    } else {
      el.setAttribute("data-state", "out");
    }
  }, [show]);

  return (
    <span ref={ref} className={`t-success-check ${className}`} data-state="out" aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none">
        <path d="M12 25.5 21 34.5 37 15" pathLength={20} />
      </svg>
    </span>
  );
}
