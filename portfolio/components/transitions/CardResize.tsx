"use client";

import { useEffect, useRef, useState } from "react";

export function CardResize({
  open,
  children,
  className = "",
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const update = () => setHeight(open ? el.scrollHeight : 0);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div
      className={`t-resize ${className}`}
      style={{ height: `${height}px`, overflow: "hidden" }}
      aria-hidden={!open}
    >
      <div ref={inner}>{children}</div>
    </div>
  );
}
