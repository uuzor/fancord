"use client";

import { useMemo, useState } from "react";
import { SectionHeading } from "@/components/portfolio/SectionHeading";
import { Accordion } from "@/components/transitions/Accordion";
import { PageSlide } from "@/components/transitions/PageSlide";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { awards, education, experience } from "@/lib/content";

export function Experience() {
  const [active, setActive] = useState(1);

  const pages = useMemo(
    () => [
      {
        id: 1,
        content: (
          <Accordion
            defaultOpen={0}
            items={experience.map((role) => ({
              title: role.title,
              meta: `${role.company} · ${role.period} · ${role.location}`,
              content: (
                <ul>
                  {role.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              ),
            }))}
          />
        ),
      },
      {
        id: 2,
        content: (
          <>
            <Accordion
              defaultOpen={0}
              items={education.map((item) => ({
                title: item.degree,
                meta: `${item.school} · ${item.period}`,
                content: <p>{item.note}</p>,
              }))}
            />
            <div className="award-list">
              {awards.map((award) => (
                <div key={award.name} className="award-row">
                  <span className="award-row__year">{award.year}</span>
                  <span className="award-row__name">{award.name}</span>
                  <span className="award-row__project">{award.project}</span>
                </div>
              ))}
            </div>
          </>
        ),
      },
    ],
    [],
  );

  return (
    <section className="section" id="experience">
      <div className="shell">
        <SectionHeading
          index="03"
          label="Path / Experience & education"
          title={[
            <>Nine years of</>,
            <>
              shipping, <em>in public.</em>
            </>,
          ]}
          lede="A short path through product teams, studios, and the occasional independent detour. Flip between the work history and the school side."
        />

        <div className="exp-layout">
          <div className="exp-copy">
            <p className="section-lede" style={{ marginTop: 0 }}>
              I have been the first design hire, the systems person, and the engineer who
              stays for the hard part. The through-line is the same: make the product feel
              smaller than it is.
            </p>
            <div className="exp-copy__stats">
              <div className="exp-stat">
                <span className="exp-stat__k">Currently</span>
                <span className="exp-stat__v">Northstar</span>
              </div>
              <div className="exp-stat">
                <span className="exp-stat__k">Focus</span>
                <span className="exp-stat__v">Design systems</span>
              </div>
              <div className="exp-stat">
                <span className="exp-stat__k">Teams</span>
                <span className="exp-stat__v">6</span>
              </div>
              <div className="exp-stat">
                <span className="exp-stat__k">Mentored</span>
                <span className="exp-stat__v">11 engineers</span>
              </div>
            </div>
            <p className="exp-note">
              This panel is a live demo of page-slide + card-resize: the container height
              tweens when the page changes.
            </p>
          </div>

          <div className="exp-stage">
            <div className="exp-controls">
              <span className="exp-controls__label">
                {active === 1 ? "Experience" : "Education & awards"} · 0{active} / 02
              </span>
              <div className="exp-controls__btns">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setActive(1)}
                  aria-label="Show experience"
                  aria-pressed={active === 1}
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setActive(2)}
                  aria-label="Show education and awards"
                  aria-pressed={active === 2}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
            <PageSlide pages={pages} active={active} />
          </div>
        </div>
      </div>
    </section>
  );
}
