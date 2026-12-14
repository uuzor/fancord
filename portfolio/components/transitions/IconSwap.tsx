"use client";

import type { ReactNode } from "react";

export function IconSwap({
  state,
  a,
  b,
  className = "",
}: {
  state: "a" | "b";
  a: ReactNode;
  b: ReactNode;
  className?: string;
}) {
  return (
    <span className={`t-icon-swap ${className}`} data-state={state}>
      <span className="t-icon" data-icon="a">
        {a}
      </span>
      <span className="t-icon" data-icon="b">
        {b}
      </span>
    </span>
  );
}
