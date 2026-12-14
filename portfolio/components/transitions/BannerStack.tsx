"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "@/components/icons";
import { readMs } from "@/lib/motion";

type Banner = {
  id: number;
  title: string;
  meta: string;
  depth: number;
  entering?: boolean;
  leaving?: boolean;
};

export function BannerStack({
  initial,
  onPush,
  className = "",
}: {
  initial: { title: string; meta: string }[];
  onPush?: () => { title: string; meta: string };
  className?: string;
}) {
  const [banners, setBanners] = useState<Banner[]>(
    initial.map((banner, index) => ({ ...banner, id: index, depth: index })),
  );
  const [spread, setSpread] = useState(false);
  const nextId = useRef(initial.length);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!banners.some((banner) => banner.entering)) return;
    const frame = requestAnimationFrame(() => {
      setBanners((current) =>
        current.map((banner) => (banner.entering ? { ...banner, entering: false } : banner)),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [banners]);

  const push = () => {
    const content = onPush?.() ?? {
      title: "New update published",
      meta: "Just now",
    };
    const id = nextId.current++;
    setBanners((current) => {
      const next: Banner[] = [
        { id, ...content, depth: 0, entering: true },
        ...current.map((banner, index) => ({ ...banner, depth: index + 1 })),
      ];
      return next.slice(0, 3).map((banner) => ({ ...banner, leaving: false }));
    });
  };

  const within = (event: React.PointerEvent) => {
    const el = stage.current?.querySelector<HTMLElement>(".t-stack");
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const spreadHeight = (el.offsetHeight + readMs("--stack-spread-gap", 8)) * 2;
    return (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY <= rect.bottom &&
      event.clientY >= rect.top - spreadHeight
    );
  };

  return (
    <div
      ref={stage}
      className={`stack-widget ${className}`}
      onPointerMove={(event) => {
        if (spread) {
          if (!within(event)) setSpread(false);
        } else if (within(event)) {
          setSpread(true);
        }
      }}
      onPointerLeave={() => setSpread(false)}
    >
      <div className="stack-widget__head">
        <span className="stack-widget__title">What&apos;s new</span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={push}>
          <Plus size={12} /> Push update
        </button>
      </div>
      <div className="stack-stage">
        <div className={`t-stack${spread ? " is-spread" : ""}`}>
          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`t-stack-banner stack-banner${banner.entering ? " is-enter" : ""}${banner.leaving ? " is-leaving" : ""}`}
              data-depth={Math.min(banner.depth, 2)}
              data-id={banner.id}
            >
              <span className="stack-banner__dot" />
              <span>
                <span className="stack-banner__title">{banner.title}</span>
                <span className="stack-banner__meta">{banner.meta}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="stack-hint">Hover to spread · click to add an update</p>
    </div>
  );
}
