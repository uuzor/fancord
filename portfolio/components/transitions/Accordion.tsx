"use client";

import { useState } from "react";

export type AccordionItem = {
  title: string;
  meta?: string;
  content: React.ReactNode;
};

export function Accordion({
  items,
  defaultOpen = 0,
}: {
  items: AccordionItem[];
  defaultOpen?: number | null;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpen);

  return (
    <div className="exp-list">
      {items.map((item, index) => {
        const open = openIndex === index;
        return (
          <div key={`${item.title}-${index}`} className="t-acc acc" data-open={open}>
            <button
              type="button"
              className="t-acc-head acc__head"
              aria-expanded={open}
              onClick={() => setOpenIndex(open ? null : index)}
            >
              <span className="acc__mark">{String(index + 1).padStart(2, "0")}</span>
              <span className="acc__title">
                {item.title}
                {item.meta ? <span className="acc__meta">{item.meta}</span> : null}
              </span>
              <span className="t-acc-chevron acc__chevron">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 6.5L8 10.5L12 6.5" />
                </svg>
              </span>
            </button>
            <div className="t-acc-panel">
              <div className="t-acc-panel-inner acc__panel-inner">{item.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
