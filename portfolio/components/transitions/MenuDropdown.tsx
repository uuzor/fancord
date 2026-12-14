"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "@/components/icons";
import { readMs } from "@/lib/motion";

export type DropdownItem = {
  title: string;
  description: string;
  href: string;
  icon: React.ReactNode;
};

export function MenuDropdown({
  label,
  items,
  origin = "top-right",
}: {
  label: string;
  items: DropdownItem[];
  origin?: "top-left" | "top-right" | "top-center" | "bottom-left" | "bottom-right" | "bottom-center";
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  const openMenu = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setClosing(false);
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    setClosing(true);
    closeTimer.current = window.setTimeout(
      () => setClosing(false),
      readMs("--dropdown-close-dur", 150),
    );
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) closeMenu();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrap} className="nav-dropdown-wrap">
      <button
        type="button"
        className="nav-link"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => (open ? closeMenu() : openMenu())}
      >
        {label}
        <ChevronDown size={12} className="nav-link__arrow" />
      </button>
      <div
        className={`t-dropdown nav-dropdown${open ? " is-open" : ""}${closing ? " is-closing" : ""}`}
        data-origin={origin}
        role="menu"
      >
        {items.map((item) => (
          <a key={item.title} className="nav-dropdown__item" href={item.href} role="menuitem">
            <span className="nav-dropdown__icon">{item.icon}</span>
            <span>
              <span className="nav-dropdown__title">{item.title}</span>
              <span className="nav-dropdown__desc">{item.description}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
