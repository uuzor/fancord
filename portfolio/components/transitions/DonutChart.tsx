"use client";

import { useEffect, useRef } from "react";
import { cubicBezier, readMs, readToken } from "@/lib/motion";

function ringPath(
  cx: number,
  cy: number,
  ro: number,
  ri: number,
  a0: number,
  a1: number,
  gap: number,
  corner: number,
) {
  const outer = ro - corner;
  const inner = ri + corner;
  const half = gap / 2 + corner;
  if (outer <= inner) return "";
  const outerDelta = Math.asin(Math.min(1, half / outer));
  const innerDelta = Math.asin(Math.min(1, half / inner));
  const o0 = a0 + outerDelta;
  const o1 = a1 - outerDelta;
  const i0 = a0 + innerDelta;
  const i1 = a1 - innerDelta;
  if (i1 - i0 <= 0 || o1 - o0 <= 0) return "";
  const point = (radius: number, angle: number) =>
    `${(cx + radius * Math.sin(angle)).toFixed(3)} ${(cy - radius * Math.cos(angle)).toFixed(3)}`;
  const largeOuter = o1 - o0 > Math.PI ? 1 : 0;
  const largeInner = i1 - i0 > Math.PI ? 1 : 0;
  return (
    `M${point(outer, o0)}A${outer} ${outer} 0 ${largeOuter} 1 ${point(outer, o1)}` +
    `L${point(inner, i1)}A${inner} ${inner} 0 ${largeInner} 0 ${point(inner, i0)}Z`
  );
}

export function DonutChart({
  values,
  colors,
  activeIndex = null,
  thickness = 14,
  className = "",
}: {
  values: number[];
  colors: string[];
  activeIndex?: number | null;
  thickness?: number;
  className?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const segments = useRef<SVGPathElement[]>([]);
  const current = useRef<number[] | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    const svgEl = svg.current;
    if (!svgEl) return;
    svgEl.replaceChildren();
    segments.current = colors.map((color) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", "t-donut-seg");
      path.style.fill = color;
      path.style.stroke = color;
      svgEl.appendChild(path);
      return path;
    });
    current.current = null;
  }, [colors]);

  useEffect(() => {
    const svgEl = svg.current;
    if (!svgEl) return;
    const viewBox = svgEl.viewBox.baseVal;
    const cx = viewBox.width / 2;
    const cy = viewBox.height / 2;
    const outer = Math.min(cx, cy);
    const inner = outer - thickness;
    const gap = parseFloat(readToken("--chart-gap", "3"));
    const corner = parseFloat(readToken("--chart-corner", "2"));

    const draw = (next: number[]) => {
      const total = next.reduce((sum, value) => sum + value, 0) || 1;
      let angle = 0;
      next.forEach((value, index) => {
        const span = (value / total) * Math.PI * 2;
        const segment = segments.current[index];
        if (segment) {
          segment.setAttribute("d", ringPath(cx, cy, outer, inner, angle, angle + span, gap, corner));
          segment.style.strokeWidth = `${2 * corner}`;
        }
        angle += span;
      });
    };

    cancelAnimationFrame(frame.current);
    const from = current.current;
    const to = values.slice();
    current.current = to;
    const duration = readMs("--chart-morph-dur", 400);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!from || !duration || reduce) {
      draw(to);
      return;
    }
    const ease = cubicBezier(0.22, 1, 0.36, 1);
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = ease(progress);
      draw(from.map((value, index) => value + (to[index] - value) * eased));
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [values, thickness]);

  useEffect(() => {
    segments.current.forEach((segment, index) => {
      segment.classList.toggle("is-dim", activeIndex !== null && activeIndex !== index);
    });
  }, [activeIndex]);

  return (
    <div className={`t-donut ${className}`} data-thickness={thickness}>
      <svg ref={svg} viewBox="0 0 140 140" aria-hidden="true" />
    </div>
  );
}
