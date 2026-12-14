"use client";

import type { CSSProperties } from "react";

const CORNERS = [0, 3, 12, 15];
const RING = [1, 2, 7, 11, 14, 13, 8, 4];
const INNER = [5, 6, 9, 10];
const TWINKLE = [7, 2, 11, 5, 14, 9, 0, 12, 3, 15, 6, 10, 13, 1, 8, 4];

type Variant = "scan" | "twinkle" | "orbit" | "pulse";

function delayFor(index: number, variant: Variant, cycle: number) {
  const col = index % 4;
  if (variant === "scan") return Math.round(col * (cycle / 10));
  if (variant === "twinkle") return Math.round(TWINKLE[index] * (cycle / 16));
  if (variant === "orbit") {
    const k = RING.indexOf(index);
    return k === -1 ? null : Math.round(k * (cycle / 8));
  }
  return Math.round((INNER.includes(index) ? 0 : 1) * (cycle * 0.16));
}

export function MatrixLoader({
  variant = "scan",
  rounded = false,
  cycle = 1200,
  className = "",
}: {
  variant?: Variant;
  rounded?: boolean;
  cycle?: number;
  className?: string;
}) {
  const dots = Array.from({ length: 16 }, (_, index) => {
    const gap = rounded && CORNERS.includes(index);
    const delay = delayFor(index, variant, cycle);
    return (
      <i
        key={index}
        className={gap ? "is-gap" : undefined}
        style={
          gap
            ? undefined
            : ({
                "--d": String(delay ?? 0),
                animation: delay === null ? "none" : undefined,
              } as CSSProperties)
        }
      />
    );
  });

  return (
    <span
      className={`t-matrix ${className}`}
      data-variant={variant}
      data-rounded={rounded ? "true" : "false"}
      aria-hidden="true"
    >
      {dots}
    </span>
  );
}
