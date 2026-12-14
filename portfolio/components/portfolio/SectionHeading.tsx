"use client";

import type { ReactNode } from "react";
import { TextsReveal } from "@/components/transitions/TextsReveal";

export function SectionHeading({
  index,
  label,
  title,
  lede,
  id,
}: {
  index: string;
  label: string;
  title: ReactNode[];
  lede?: string;
  id?: string;
}) {
  return (
    <div className="section-head" id={id}>
      <div className="section-head__meta">
        <span className="section-index">{index}</span>
        <span className="eyebrow">{label}</span>
      </div>
      <div className="section-head__body">
        <TextsReveal as="h2" className="section-title" lines={title} />
        {lede ? <p className="section-lede">{lede}</p> : null}
      </div>
      <span className="section-head__mark" aria-hidden="true">
        +
      </span>
    </div>
  );
}
