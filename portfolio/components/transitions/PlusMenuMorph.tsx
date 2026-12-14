"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Close } from "@/components/icons";

export type QuickItem = {
  label: string;
  href?: string;
  onClick?: () => void;
  icon: React.ReactNode;
};

export function PlusMenuMorph({
  items,
  label = "Quick actions",
}: {
  items: QuickItem[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className="quick-menu">
      <div className="t-morph" data-open={open}>
        <div className="t-morph-menu quick-menu__menu">
          <div className="quick-menu__label">{label}</div>
          {items.map((item) =>
            item.href ? (
              <a key={item.label} className="quick-menu__item" href={item.href}>
                {item.icon}
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                className="quick-menu__item"
                onClick={() => {
                  item.onClick?.();
                  setOpen(false);
                }}
              >
                {item.icon}
                {item.label}
              </button>
            ),
          )}
          <button type="button" className="quick-menu__item" onClick={() => setOpen(false)}>
            <Close size={14} /> Close
          </button>
        </div>
        <button
          type="button"
          className="t-morph-plus"
          aria-expanded={open}
          aria-label={open ? "Close quick actions" : "Open quick actions"}
          onClick={() => setOpen((current) => !current)}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}
