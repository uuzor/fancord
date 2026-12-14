"use client";

import { useMemo, useState } from "react";
import { SectionHeading } from "@/components/portfolio/SectionHeading";
import { DonutChart } from "@/components/transitions/DonutChart";
import { ReasoningStream } from "@/components/transitions/ReasoningStream";
import { TodoReorder } from "@/components/transitions/TodoReorder";
import { Spark } from "@/components/icons";
import { nowItems, reasons, skills } from "@/lib/content";

export function About() {
  const [activeSkill, setActiveSkill] = useState<number | null>(null);
  const reasonLines = useMemo(
    () =>
      reasons.map((reason) => (
        <>
          <span className="reason-key">{reason.key} →</span> {reason.text}
        </>
      )),
    [],
  );
  const values = useMemo(() => skills.map((skill) => skill.value), []);
  const colors = useMemo(() => skills.map((skill) => skill.color), []);

  return (
    <section className="section" id="about">
      <div className="shell">
        <SectionHeading
          index="02"
          label="About / How I work"
          title={[
            <>A small, deliberate</>,
            <>
              toolkit for <em>shipping.</em>
            </>,
          ]}
          lede="I like the unglamorous parts: naming things, removing steps, and making the last ten percent feel inevitable. Here is the short version."
        />

        <div className="about-grid">
          <div className="about-col">
            <div className="card reason-card">
              <div className="card__head">
                <span className="card__title">Reasoning / a working loop</span>
                <span className="chip chip--accent">
                  <span className="dot" /> live
                </span>
              </div>
              <div className="card__body">
                <div className="reason">
                  <ReasoningStream lines={reasonLines} />
                </div>
                <div className="reason-foot">
                  <span className="reason-foot__status">
                    <Spark size={11} /> Open to new problems
                  </span>
                  <span className="mono muted">scrolls every 840ms</span>
                </div>
              </div>
            </div>

            <div className="about-note">
              <div className="about-note__item">
                <div className="about-note__k">Based in</div>
                <div className="about-note__v">Lisbon, Portugal</div>
              </div>
              <div className="about-note__item">
                <div className="about-note__k">Working</div>
                <div className="about-note__v">Remote, EU hours</div>
              </div>
              <div className="about-note__item">
                <div className="about-note__k">Default mode</div>
                <div className="about-note__v">Prototype in the browser</div>
              </div>
            </div>
          </div>

          <div className="about-col">
            <div className="card now-card">
              <div className="card__head">
                <span className="card__title">Now / priorities</span>
                <span className="mono muted">drag to reorder</span>
              </div>
              <div className="card__body">
                <TodoReorder items={nowItems} />
                <p className="now-hint">Pointer-driven reorder · DOM order commits on drop</p>
              </div>
            </div>

            <div className="card skill-card">
              <div className="card__head">
                <span className="card__title">Where the time goes</span>
                <span className="mono muted">last 12 months</span>
              </div>
              <div className="card__body">
                <div className="donut-wrap">
                  <DonutChart values={values} colors={colors} activeIndex={activeSkill} />
                  <div className="t-donut-center">
                    <span className="donut-center__value">9</span>
                    <span className="donut-center__label">years in</span>
                  </div>
                </div>
                <div className="legend">
                  {skills.map((skill, index) => (
                    <button
                      key={skill.label}
                      type="button"
                      className="legend-row"
                      onPointerEnter={() => setActiveSkill(index)}
                      onPointerLeave={() => setActiveSkill(null)}
                      onFocus={() => setActiveSkill(index)}
                      onBlur={() => setActiveSkill(null)}
                    >
                      <span
                        className="legend-row__dot"
                        style={{ "--legend-color": skill.color } as React.CSSProperties}
                      />
                      <span>{skill.label}</span>
                      <span className="legend-row__value">{skill.value}%</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
