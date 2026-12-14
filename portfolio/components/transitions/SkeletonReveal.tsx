"use client";

import { useEffect, useRef } from "react";

export function SkeletonReveal({
  loading,
  skeleton,
  children,
  height = 188,
  className = "",
}: {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  height?: number;
  className?: string;
}) {
  const skeletonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading) return;
    const el = skeletonRef.current;
    if (!el) return;
    el.classList.remove("is-pulsing");
    void el.offsetWidth;
    el.classList.add("is-pulsing");
  }, [loading]);

  return (
    <div
      className={`t-skel ${className}${loading ? "" : " is-revealed"}`}
      data-state={loading ? "loading" : "ready"}
      style={{ height }}
    >
      <div ref={skeletonRef} className={`t-skel-skeleton${loading ? " is-pulsing" : ""}`}>
        {skeleton}
      </div>
      <div className="t-skel-content">{children}</div>
    </div>
  );
}
