"use client";

import { useEffect, useRef } from "react";
import { cubicBezier } from "@/lib/motion";

const STEP = (50 * Math.PI) / 180;
const ENTER_MS = 120;
const FADE_END = 1.8;
const LAND_AT = 0.6;
const ARRIVE_AT = 0.29;
const CLEAR_MS = 200;

type Tokens = {
  stepDur: number;
  stagger: number;
  ease: (t: number) => number;
  offset: number;
  sideScale: number;
  sideBlur: number;
  sideOpacity: number;
  centerScale: number;
  centerBlur: number;
  anticDur: number;
  anticScale: number;
  anticLift: number;
  landDur: number;
  landPeak: number;
};

type Column = {
  cells: HTMLSpanElement[];
  digit: number;
  from: number;
  done: boolean;
  landAt?: number;
  landFrom?: { scale: number; back: number };
};

function token(name: string, fallback: number) {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isNaN(value) ? fallback : value;
}

function length(el: HTMLElement, name: string, fallbackEm: number) {
  const probe = document.createElement("span");
  probe.style.cssText = `position:absolute;visibility:hidden;width:var(${name})`;
  el.appendChild(probe);
  const px = probe.getBoundingClientRect().width;
  probe.remove();
  return px || fallbackEm * (parseFloat(getComputedStyle(el).fontSize) || 24);
}

function readTokens(el: HTMLElement): Tokens {
  const css = getComputedStyle(document.documentElement);
  const match = css.getPropertyValue("--reel-ease").match(/cubic-bezier\(([^)]+)\)/);
  const points = match ? match[1].split(",").map(Number) : [0.35, -0.02, 0.43, 1];
  return {
    stepDur: token("--reel-step-dur", 130),
    stagger: token("--reel-stagger", 90),
    ease: cubicBezier(points[0], points[1], points[2], points[3]),
    offset: length(el, "--reel-side-offset", 0.52),
    sideScale: token("--reel-side-scale", 0.7),
    sideBlur: length(el, "--reel-side-blur", 0.083),
    sideOpacity: token("--reel-side-opacity", 0.17),
    centerScale: token("--reel-center-scale", 0.9),
    centerBlur: length(el, "--reel-center-blur", 0.042),
    anticDur: token("--reel-antic-dur", 100),
    anticScale: token("--reel-antic-scale", 0.94),
    anticLift: length(el, "--reel-antic-lift", 0.125),
    landDur: token("--reel-land-dur", 740),
    landPeak: token("--reel-land-peak", 1.03),
  };
}

function smooth(x: number) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}

function wave(s: number) {
  return s >= 1 ? 0 : Math.exp(-3 * s) * Math.cos(3 * Math.PI * s) * (1 - s);
}

const WAVE_TROUGH = (() => {
  let low = 0;
  for (let i = 1; i < 400; i++) low = Math.min(low, wave(i / 400));
  return -low;
})();

function buildColumns(el: HTMLElement, str: string) {
  el.replaceChildren();
  const columns: Column[] = [];
  for (const char of str) {
    if (char < "0" || char > "9") {
      const separator = document.createElement("span");
      separator.className = "t-reel-sep";
      separator.textContent = char;
      el.appendChild(separator);
      continue;
    }
    const column = document.createElement("span");
    column.className = "t-reel-col";
    const sizer = document.createElement("span");
    sizer.className = "t-reel-sizer";
    sizer.textContent = "0";
    column.appendChild(sizer);
    const cells: HTMLSpanElement[] = [];
    for (let digit = 0; digit < 10; digit++) {
      const cell = document.createElement("span");
      cell.className = "t-reel-digit";
      cell.textContent = String(digit);
      column.appendChild(cell);
      cells.push(cell);
    }
    el.appendChild(column);
    columns.push({ cells, digit: Number(char), from: 0, done: false });
  }
  return columns;
}

function rest(column: Column, digit: number) {
  column.cells.forEach((cell, index) => {
    cell.style.transform = "none";
    cell.style.filter = "none";
    cell.style.zIndex = "";
    cell.style.opacity = index === digit ? "1" : "0";
  });
}

function look(dist: number, middle: number, tokens: Tokens) {
  const angle = Math.min(dist * STEP, Math.PI / 2);
  const face = (Math.cos(angle) - Math.cos(STEP)) / (1 - Math.cos(STEP));
  return {
    angle,
    scale: tokens.sideScale + (middle - tokens.sideScale) * face,
    back:
      dist <= 1
        ? 1 + (tokens.sideOpacity - 1) * dist
        : tokens.sideOpacity * (1 - (dist - 1) / (FADE_END - 1)),
  };
}

function place(
  column: Column,
  pos: number,
  spread: number,
  middle: number,
  tokens: Tokens,
  land: { arrive: number; lift: number; scale: number; opacity: number } | null,
) {
  const radius = tokens.offset / Math.sin(STEP);
  column.cells.forEach((cell, digit) => {
    let p = (((digit - pos) % 10) + 10) % 10;
    if (p > 5) p -= 10;
    const dist = Math.abs(p);
    if (dist >= FADE_END) {
      cell.style.opacity = "0";
      return;
    }
    const view = look(dist, middle, tokens);
    let y = (p < 0 ? 1 : -1) * radius * Math.sin(view.angle);
    const blur = (tokens.centerBlur + (tokens.sideBlur - tokens.centerBlur) * Math.min(dist, 1)) * spread;
    const away = Math.max(0, Math.min(1, (dist - 0.3) / 0.5));
    let opacity = view.back * (1 - (1 - spread) * away);
    let scale = view.scale;
    let z = 100 - Math.round(dist * 10);
    if (land && digit === column.digit) {
      y = y * land.arrive + land.lift;
      scale = land.scale;
      opacity = land.opacity;
      z = 200;
    }
    cell.style.transform = `translateY(${y.toFixed(2)}px) scale(${scale.toFixed(4)})`;
    cell.style.filter = blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : "none";
    cell.style.opacity = opacity.toFixed(3);
    cell.style.zIndex = String(z);
  });
}

function roll(el: HTMLElement, from: number, to: number) {
  const str = to.toLocaleString("en-US");
  el.setAttribute("aria-label", str);
  const columns = buildColumns(el, str);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    columns.forEach((column) => rest(column, column.digit));
    return () => {};
  }
  const tokens = readTokens(el);
  const fromDigits = String(from).padStart(columns.length, "0").slice(-columns.length);
  columns.forEach((column, index) => {
    column.from = Number(fromDigits[index]);
    rest(column, column.from);
    if (column.from === column.digit) column.done = true;
  });
  const start = performance.now();
  let frame = 0;
  const tick = () => {
    const time = performance.now() - start;
    let running = false;
    columns.forEach((column, index) => {
      if (column.done) return;
      const local = time - index * tokens.stagger;
      if (local <= 0) {
        running = true;
        return;
      }
      const total = (column.digit - column.from + 10) % 10;
      const pos = column.from + total * tokens.ease(local / (total * tokens.stepDur));
      const enter = Math.min(1, local / ENTER_MS);
      if (column.landAt === undefined && column.from + total - pos < LAND_AT) column.landAt = time;
      const since = column.landAt === undefined ? -1 : time - column.landAt;
      if (since >= tokens.anticDur + tokens.landDur) {
        rest(column, column.digit);
        column.done = true;
        return;
      }
      running = true;
      const middle = 1 + (tokens.centerScale - 1) * enter;
      let spread = enter;
      let land: { arrive: number; lift: number; scale: number; opacity: number } | null = null;
      if (since >= 0) {
        if (!column.landFrom) column.landFrom = look(column.from + total - pos, middle, tokens);
        const arrive = 1 - smooth(since / (tokens.anticDur + tokens.landDur * ARRIVE_AT));
        if (since < tokens.anticDur) {
          const anticipation = smooth(since / tokens.anticDur);
          land = {
            scale: column.landFrom.scale + (tokens.anticScale - column.landFrom.scale) * anticipation,
            lift: -tokens.anticLift * anticipation,
            opacity: column.landFrom.back + (1 - column.landFrom.back) * anticipation,
            arrive,
          };
        } else {
          const spring = since - tokens.anticDur;
          const springProgress = spring / tokens.landDur;
          const bounce = wave(springProgress);
          land = {
            scale:
              springProgress < 1 / 6
                ? 1 + (tokens.anticScale - 1) * bounce
                : 1 - ((tokens.landPeak - 1) * bounce) / WAVE_TROUGH,
            lift: -tokens.anticLift * bounce,
            opacity: 1,
            arrive,
          };
          spread = 1 - Math.min(1, spring / CLEAR_MS);
        }
      }
      place(column, pos, spread, middle, tokens, land);
    });
    if (running) frame = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(frame);
}

export function SpinningCounter({
  value,
  className = "",
  onClick,
}: {
  value: number;
  className?: string;
  onClick?: () => void;
}) {
  const reel = useRef<HTMLSpanElement>(null);
  const current = useRef(value);

  useEffect(() => {
    const el = reel.current;
    if (!el) return;
    const columns = buildColumns(el, value.toLocaleString("en-US"));
    columns.forEach((column) => rest(column, column.digit));
    current.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = reel.current;
    if (!el || value === current.current) return;
    const cancel = roll(el, current.current, value);
    current.current = value;
    return cancel;
  }, [value]);

  return (
    <span
      ref={reel}
      className={`t-reel ${className}`}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
      aria-label={value.toLocaleString("en-US")}
    />
  );
}
