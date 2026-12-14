"use client";

import { useEffect, useRef, useState } from "react";

export type Page = {
  id: number;
  content: React.ReactNode;
};

export function PageSlide({
  pages,
  active,
  className = "",
}: {
  pages: Page[];
  active: number;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Record<number, HTMLElement | null>>({});
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const page = pageRefs.current[active];
    const el = page?.firstElementChild as HTMLElement | null;
    if (!el) return;
    const update = () => setHeight(el.scrollHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active, pages]);

  return (
    <div
      ref={stage}
      className={`t-page-slide t-resize page-slide ${className}`}
      data-page={active}
      style={{ height: `${height}px` }}
    >
      {pages.map((page) => (
        <section
          key={page.id}
          ref={(node) => {
            pageRefs.current[page.id] = node;
          }}
          className="t-page"
          data-page-id={page.id}
          aria-hidden={page.id !== active}
        >
          <div className="t-page-inner">{page.content}</div>
        </section>
      ))}
    </div>
  );
}
