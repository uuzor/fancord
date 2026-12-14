"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { readMs, reflow } from "@/lib/motion";

export type ErrorShakeHandle = {
  shake: () => void;
};

export const ErrorShake = forwardRef<
  ErrorShakeHandle,
  { children: React.ReactNode; message: string; className?: string }
>(function ErrorShake({ children, message, className = "" }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLDivElement>(null);
  const revert = useRef<number | null>(null);

  const clear = () => {
    if (revert.current) window.clearTimeout(revert.current);
    revert.current = null;
    wrap.current?.classList.remove("is-error");
    input.current?.classList.remove("is-error");
  };

  useImperativeHandle(ref, () => ({
    shake: () => {
      const wrapEl = wrap.current;
      const inputEl = input.current;
      if (!wrapEl || !inputEl) return;
      wrapEl.classList.add("is-error");
      inputEl.classList.add("is-error");
      inputEl.classList.remove("is-shaking");
      reflow(inputEl);
      inputEl.classList.add("is-shaking");
      const shakeMs =
        readMs("--shake-dur-a", 80) * 2 + readMs("--shake-dur-b", 60) * 2;
      window.setTimeout(() => inputEl.classList.remove("is-shaking"), shakeMs + 20);
      if (revert.current) window.clearTimeout(revert.current);
      revert.current = window.setTimeout(clear, shakeMs + readMs("--revert-hold", 3000));
    },
  }));

  useEffect(() => {
    const inputEl = wrap.current?.querySelector("input, textarea");
    const onInput = () => clear();
    inputEl?.addEventListener("input", onInput);
    return () => {
      inputEl?.removeEventListener("input", onInput);
      if (revert.current) window.clearTimeout(revert.current);
    };
  }, []);

  return (
    <div ref={wrap} className={`t-input-wrap ${className}`}>
      <div ref={input} className="t-input">
        {children}
      </div>
      <p className="t-error-msg">{message}</p>
    </div>
  );
});
