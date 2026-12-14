"use client";

import { useState } from "react";
import { SectionHeading } from "@/components/portfolio/SectionHeading";
import { AvatarGroup } from "@/components/transitions/AvatarGroup";
import { LearnMore } from "@/components/transitions/LearnMore";
import { TextSoftSwap } from "@/components/transitions/TextSoftSwap";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { useInterval } from "@/lib/hooks";
import { collaborators, testimonials } from "@/lib/content";

export function Testimonials() {
  const [index, setIndex] = useState(0);
  const quote = testimonials[index];

  useInterval(() => setIndex((current) => (current + 1) % testimonials.length), 7000);

  const go = (direction: number) => {
    setIndex((current) => (current + direction + testimonials.length) % testimonials.length);
  };

  return (
    <section className="section testimonials" id="testimonials">
      <div className="shell">
        <SectionHeading
          index="04"
          label="Words / Testimonials"
          title={[
            <>The work is only</>,
            <>
              half the <em>story.</em>
            </>,
          ]}
          lede="A few notes from the people who had to live with the result. Rotating on a soft cross-blur, because even quotes deserve a transition."
        />

        <div className="quote-layout">
          <div className="quote-card">
            <span className="quote-mark">Testimonial / 0{index + 1}</span>
            <blockquote className="quote-body">
              <TextSoftSwap text={`“${quote.quote}”`} wrap />
            </blockquote>
            <div>
              <div className="quote-author">
                <span
                  className="quote-author__avatar"
                  style={{ "--author-bg": quote.color } as React.CSSProperties}
                >
                  {quote.initials}
                </span>
                <div>
                  <div className="quote-author__name">{quote.name}</div>
                  <div className="quote-author__role">{quote.role}</div>
                </div>
              </div>
              <div className="quote-controls">
                <div className="quote-dots">
                  {testimonials.map((item, dotIndex) => (
                    <button
                      key={item.name}
                      type="button"
                      className="quote-dot"
                      aria-label={`Show testimonial from ${item.name}`}
                      aria-current={dotIndex === index}
                      onClick={() => setIndex(dotIndex)}
                    />
                  ))}
                </div>
                <div className="exp-controls__btns">
                  <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="Previous testimonial">
                    <ChevronLeft size={15} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Next testimonial">
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <aside className="quote-side">
            <span className="quote-side__label">Collaborators</span>
            <div className="quote-side__avatars">
              <AvatarGroup items={collaborators} />
            </div>
            <p className="quote-side__copy">
              Designers, engineers, and founders I have shipped with over the last nine
              years. Hover the stack — the lift falls off with distance.
            </p>
            <div className="quote-side__foot">
              <LearnMore href="#contact">Add yourself to the stack</LearnMore>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
