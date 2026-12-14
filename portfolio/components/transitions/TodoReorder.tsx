"use client";

import { useRef, useState } from "react";
import { Grip } from "@/components/icons";
import { readMs } from "@/lib/motion";

export type ReorderItem = {
  id: string;
  text: string;
  meta: string;
  color: string;
};

type DragState = {
  item: HTMLLIElement;
  rows: HTMLLIElement[];
  from: number;
  to: number;
  startY: number;
  step: number;
  id: string;
};

export function TodoReorder({ items }: { items: ReorderItem[] }) {
  const [order, setOrder] = useState(items);
  const list = useRef<HTMLUListElement>(null);
  const drag = useRef<DragState | null>(null);
  const pending = useRef<number | null>(null);

  const slot = () => {
    const el = list.current;
    if (!el || el.children.length === 0) return 0;
    const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
    return (el.children[0] as HTMLElement).getBoundingClientRect().height + gap;
  };

  const finish = (state: DragState) => {
    const { item, rows, from, to, step, id } = state;
    item.classList.remove("is-dragging");
    item.style.setProperty("--rest", `${(to - from) * step}px`);
    item.classList.add("is-settling");

    const run = () => {
      setOrder((current) => {
        const next = current.slice();
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
      rows.forEach((row) => {
        row.style.transition = "none";
        row.style.transform = "";
        row.style.removeProperty("--dy");
        row.style.removeProperty("--rest");
      });
      item.classList.remove("is-settling");
      requestAnimationFrame(() => {
        rows.forEach((row) => {
          row.style.transition = "";
        });
        void id;
      });
    };
    pending.current = window.setTimeout(run, readMs("--reorder-drop", 260));
  };

  const onPointerDown = (event: React.PointerEvent<HTMLUListElement>) => {
    const target = (event.target as HTMLElement).closest(".t-reorder-item") as HTMLLIElement | null;
    if (!target || event.button !== 0) return;
    const el = list.current;
    if (!el) return;
    if (pending.current) {
      window.clearTimeout(pending.current);
      pending.current = null;
    }
    const rows = Array.from(el.children) as HTMLLIElement[];
    drag.current = {
      item: target,
      rows,
      from: rows.indexOf(target),
      to: rows.indexOf(target),
      startY: event.clientY,
      step: slot(),
      id: target.dataset.id ?? "",
    };
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for a synthetic pointer; the drag still works.
    }
    target.classList.add("is-dragging");
    target.style.setProperty("--dy", "0px");
  };

  const onPointerMove = (event: React.PointerEvent<HTMLUListElement>) => {
    const state = drag.current;
    if (!state) return;
    const dy = event.clientY - state.startY;
    state.item.style.setProperty("--dy", `${dy}px`);
    const to = Math.max(0, Math.min(state.rows.length - 1, state.from + Math.round(dy / state.step)));
    if (to === state.to) return;
    state.to = to;
    state.rows.forEach((row, index) => {
      if (row === state.item) return;
      let shift = 0;
      if (state.from < to && index > state.from && index <= to) shift = -state.step;
      if (state.from > to && index >= to && index < state.from) shift = state.step;
      row.style.transform = `translateY(${shift}px)`;
    });
  };

  const onPointerUp = () => {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    finish(state);
  };

  return (
    <ul
      ref={list}
      className="t-reorder now-list"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {order.map((item) => (
        <li key={item.id} className="t-reorder-item now-item" data-id={item.id}>
          <span className="now-item__grip" aria-hidden="true">
            <Grip size={12} />
          </span>
          <span className="now-item__dot" style={{ "--item-color": item.color } as React.CSSProperties} />
          <span className="now-item__text">{item.text}</span>
          <span className="now-item__meta">{item.meta}</span>
        </li>
      ))}
    </ul>
  );
}
