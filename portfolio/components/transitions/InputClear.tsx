"use client";

import { useEffect, useRef } from "react";
import { cubicBezier, readMs, readToken } from "@/lib/motion";
import { Close } from "@/components/icons";

export function InputClear({
  value,
  onChange,
  onClear,
  placeholder = "Search",
  ariaLabel = "Search",
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const phold = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const clearing = useRef(false);

  useEffect(() => {
    const wrapEl = wrap.current;
    const mirrorEl = mirror.current;
    if (!wrapEl || !mirrorEl) return;
    const has = value.length > 0;
    wrapEl.classList.toggle("has-value", has);
    if (has) mirrorEl.textContent = value.replace(/ /g, "\u00a0");
  }, [value]);

  const buildGlow = (text: string) => {
    const inputEl = input.current;
    const wrapEl = wrap.current;
    if (!inputEl || !wrapEl) return "";
    const canvas = document.createElement("canvas").getContext("2d");
    if (!canvas) return "";
    canvas.font = getComputedStyle(inputEl).font;
    const isDark = document.documentElement.dataset.theme === "dark";
    const rgb = isDark ? "255,255,255" : "0,0,0";
    const width = wrapEl.clientWidth || 280;
    const padLeft = parseFloat(getComputedStyle(inputEl).paddingLeft) || 12;
    const spread = parseFloat(readToken("--glow-spread", "1.5"));
    const layers: string[] = [];
    let x = 0;
    text.split(/(\s+)/).forEach((segment) => {
      const segmentWidth = canvas.measureText(segment).width;
      if (segment.trim()) {
        const center = padLeft + x + segmentWidth / 2;
        const half = Math.max(segmentWidth * 0.45, 8) * spread;
        (
          [
            [0, 0.8, 7, 0.22],
            [half * 0.45, 0.55, 8, 0.18],
            [-half * 0.4, 0.65, 6, 0.16],
            [half * 0.15, 0.9, 5, 0.14],
          ] as const
        ).forEach(([dx, radiusWidth, radiusHeight, alpha]) => {
          const left = (((center + dx) / width) * 100).toFixed(2);
          layers.push(
            `radial-gradient(ellipse ${Math.max(half * radiusWidth, 2).toFixed(1)}px ${radiusHeight}px at ${left}% 100%, rgba(${rgb},${alpha}), transparent)`,
          );
        });
      }
      x += segmentWidth;
    });
    return layers.join(", ");
  };

  const clearWithAnimation = () => {
    const wrapEl = wrap.current;
    const inputEl = input.current;
    const mirrorEl = mirror.current;
    const pholdEl = phold.current;
    const glowEl = glow.current;
    if (!wrapEl || !inputEl || !mirrorEl || !pholdEl || !glowEl) return;
    if (clearing.current || !inputEl.value) return;
    clearing.current = true;
    const keepFocus = document.activeElement === inputEl;
    mirrorEl.textContent = inputEl.value.replace(/ /g, "\u00a0");

    const total = readMs("--clear-dur", 1000);
    const outDur = readMs("--clear-out-dur", 400);
    const inDur = readMs("--clear-in-dur", 400);
    const outFly = readMs("--clear-out-fly", 12);
    const inFly = readMs("--clear-in-fly", 12);
    const blur = readMs("--clear-blur", 2);
    const delay = readMs("--glow-delay", 50);
    const peakAt = readMs("--glow-peak-at", 0.15);
    const glowOpacity = readMs("--glow-opacity", 0.42);
    const easeOut = cubicBezier(0.22, 1, 0.36, 1);
    const easeIn = cubicBezier(0.22, 1, 0.36, 1);

    wrapEl.classList.remove("has-value");
    wrapEl.classList.add("is-clearing");
    glowEl.style.background = buildGlow(mirrorEl.textContent || "");
    glowEl.style.opacity = "0";
    pholdEl.style.transform = `translateY(-${inFly}px)`;
    pholdEl.style.opacity = "0.9";
    pholdEl.style.filter = `blur(${blur}px)`;

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const out = easeOut(Math.min(1, elapsed / outDur));
      mirrorEl.style.transform = `translateY(${(out * outFly).toFixed(1)}px)`;
      mirrorEl.style.opacity = (1 - out).toFixed(3);
      mirrorEl.style.filter = `blur(${(out * blur).toFixed(1)}px)`;

      const enter = easeIn(Math.min(1, elapsed / inDur));
      pholdEl.style.transform = `translateY(${(-inFly + enter * inFly).toFixed(1)}px)`;
      pholdEl.style.opacity = (0.9 + enter * 0.1).toFixed(3);
      pholdEl.style.filter = `blur(${(blur - enter * blur).toFixed(1)}px)`;

      let glowValue = 0;
      if (elapsed > delay) {
        const progress = Math.min(1, (elapsed - delay) / Math.max(1, total - delay));
        glowValue = progress < peakAt ? progress / peakAt : 1 - (progress - peakAt) / (1 - peakAt);
      }
      glowEl.style.opacity = (glowValue * glowOpacity).toFixed(3);

      if (elapsed < total) {
        requestAnimationFrame(tick);
      } else {
        wrapEl.classList.remove("is-clearing");
        [mirrorEl, pholdEl].forEach((el) => (el.style.cssText = ""));
        mirrorEl.textContent = "";
        glowEl.style.opacity = "0";
        glowEl.style.background = "";
        clearing.current = false;
        onClear();
        if (keepFocus) requestAnimationFrame(() => inputEl.focus({ preventScroll: true }));
      }
    };
    requestAnimationFrame(tick);
  };

  return (
    <div ref={wrap} className={`t-clear ${className}${value ? " has-value" : ""}`}>
      <input
        ref={input}
        type="text"
        value={value}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") clearWithAnimation();
        }}
      />
      <div ref={mirror} className="t-clear-mirror" aria-hidden="true" />
      <div ref={phold} className="t-clear-placeholder" aria-hidden="true">
        {placeholder}
      </div>
      <div ref={glow} className="t-clear-glow" aria-hidden="true" />
      <button
        type="button"
        className="t-clear-btn"
        aria-label="Clear search"
        onPointerDown={(event) => {
          if (document.activeElement === input.current) event.preventDefault();
        }}
        onClick={clearWithAnimation}
      >
        <Close size={12} />
      </button>
    </div>
  );
}
