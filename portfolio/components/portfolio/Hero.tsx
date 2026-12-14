"use client";

import { useState } from "react";
import { useInterval } from "@/lib/hooks";
import { site, collaborators } from "@/lib/content";
import { AvatarGroup } from "@/components/transitions/AvatarGroup";
import { CopyEmail } from "@/components/portfolio/CopyEmail";
import { LearnMore } from "@/components/transitions/LearnMore";
import { NumberPopIn } from "@/components/transitions/NumberPopIn";
import { ShimmerText } from "@/components/transitions/ShimmerText";
import { SpinningCounter } from "@/components/transitions/SpinningCounter";
import { StreamingText } from "@/components/transitions/StreamingText";
import { TextMorph } from "@/components/transitions/TextMorph";
import { ThinkingStates } from "@/components/transitions/ThinkingStates";
import { Tooltip } from "@/components/transitions/Tooltip";
import { Refresh, Spark } from "@/components/icons";

const ticker = [
  "Design systems",
  "Product engineering",
  "Interface craft",
  "Motion",
  "Type",
  "Accessibility",
  "Prototyping",
];

export function Hero() {
  const [roleIndex, setRoleIndex] = useState(0);
  const [stars, setStars] = useState(site.stats.stars);
  const [replay, setReplay] = useState(0);

  useInterval(() => setRoleIndex((index) => (index + 1) % site.roles.length), 2800);

  return (
    <section className="hero" id="top">
      <div className="shell">
        <div className="hero-meta">
          <span className="mono">Portfolio / 2026</span>
          <span className="mono">Lisbon · 38.7°N</span>
          <span className="hero-meta__status">
            <span className="dot" />
            <ShimmerText text={site.availability} />
          </span>
        </div>

        <div className="hero-grid">
          <div className="hero-main">
            <div className="hero-kicker">
              <span className="hero-kicker__line" />
              Design engineer for the awkward middle
            </div>

            <h1 className="hero-title display">
              <span className="hero-line hero-line--solid">Alex</span>
              <span className="hero-line hero-line--outline">
                Rivera<span className="hero-title__dot">.</span>
              </span>
            </h1>

            <div className="hero-role">
              <span>Working as</span>
              <TextMorph text={site.roles[roleIndex]} />
            </div>

            <p className="hero-copy">
              <StreamingText text={site.intro} replayKey={replay} />
            </p>

            <div className="hero-actions">
              <LearnMore href="#work">View selected work</LearnMore>
              <CopyEmail />
              <a className="btn btn--ghost" href="#contact">
                Start a project
              </a>
            </div>

            <div className="hero-status">
              <Spark size={12} />
              <span className="mono">Now</span>
              <ThinkingStates states={site.statuses} />
              <Tooltip label="Replay intro">
                <button
                  type="button"
                  className="hero-replay"
                  aria-label="Replay intro"
                  onClick={() => setReplay((current) => current + 1)}
                >
                  <Refresh size={12} />
                </button>
              </Tooltip>
            </div>
          </div>

          <aside className="hero-aside" aria-label="At a glance">
            <div className="hero-panel">
              <div className="hero-panel__top">
                <span className="hero-panel__label">Specimen / 01</span>
                <span className="hero-panel__sig">AR</span>
              </div>

              <div className="hero-portrait">
                <div className="hero-portrait__grid" aria-hidden="true" />
                <div className="hero-portrait__grain" />
                <span className="hero-portrait__initials">{site.initials}</span>
                <span className="hero-portrait__tag">
                  <span className="dot" />
                  {site.location}
                </span>
              </div>

              <div className="hero-stats">
                <div className="hero-stat">
                  <div className="hero-stat__value">
                    <NumberPopIn value={site.stats.years} format={(value) => `${value}+`} />
                  </div>
                  <div className="hero-stat__label">Years shipping</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat__value">
                    <NumberPopIn value={site.stats.projects} />
                  </div>
                  <div className="hero-stat__label">Products shipped</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat__value">
                    <SpinningCounter value={stars} onClick={() => setStars((value) => value + 1)} />
                  </div>
                  <div className="hero-stat__label">GitHub stars</div>
                </div>
                <div className="hero-stat">
                  <div className="hero-stat__value">
                    <NumberPopIn value={site.stats.talks} />
                  </div>
                  <div className="hero-stat__label">Talks & workshops</div>
                </div>
              </div>

              <div className="hero-avatars">
                <p className="hero-avatars__copy">Built with good people at</p>
                <AvatarGroup items={collaborators} />
              </div>
            </div>
          </aside>
        </div>

        <div className="hero-ticker" aria-hidden="true">
          <div className="hero-ticker__track">
            {[...ticker, ...ticker].map((item, index) => (
              <span key={`${item}-${index}`}>
                {item} <b>✦</b>
              </span>
            ))}
          </div>
        </div>

        <div className="hero-scroll">
          <span className="hero-scroll__line" />
          Scroll to explore
          <span className="mono" style={{ marginLeft: "auto" }}>
            38 transitions in the system
          </span>
        </div>
      </div>
    </section>
  );
}
