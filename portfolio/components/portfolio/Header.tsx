"use client";

import { useState } from "react";
import Link from "next/link";
import { MenuDropdown } from "@/components/transitions/MenuDropdown";
import { NotificationBadge } from "@/components/transitions/NotificationBadge";
import { PanelReveal } from "@/components/transitions/PanelReveal";
import { IconSwap } from "@/components/transitions/IconSwap";
import { ThemeToggle } from "@/components/portfolio/ThemeToggle";
import { ArrowUpRight, Close, FileText, Layers, Menu, Spark } from "@/components/icons";
import { site } from "@/lib/content";

const workItems = [
  {
    title: "Selected work",
    description: "Six products, systems, and experiments.",
    href: "#work",
    icon: <Layers size={14} />,
  },
  {
    title: "Motion system",
    description: "Every transition in this template, isolated.",
    href: "/motion",
    icon: <Spark size={14} />,
  },
  {
    title: "Case studies",
    description: "The longer story behind the work.",
    href: "#work",
    icon: <FileText size={14} />,
  },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pings, setPings] = useState(2);

  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      <header className="site-header">
        <div className="shell nav">
          <Link className="brand" href="#top" aria-label={`${site.name} — home`}>
            <span className="brand__mark">AR</span>
            <span className="brand__stack">
              <span className="brand__name">
                Alex Rivera<span className="brand__dot">.</span>
              </span>
              <span className="brand__role">Design engineer</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary">
            <MenuDropdown label="01 — Work" items={workItems} />
            <a className="nav-link" href="#about">
              <span className="nav-link__num">02</span>About
            </a>
            <a className="nav-link" href="#experience">
              <span className="nav-link__num">03</span>Path
            </a>
            <Link className="nav-link" href="/motion">
              <span className="nav-link__num">04</span>Motion
            </Link>
          </nav>

          <div className="nav-actions">
            <span className="nav-status">
              <span className="dot" />
              Open for work
            </span>
            <ThemeToggle />
            <a
              className="nav-cta"
              href="#contact"
              onClick={() => setPings(0)}
              aria-label="Contact, 2 new messages"
            >
              Start a project
              <ArrowUpRight size={13} />
              <NotificationBadge count={pings} open={pings > 0} />
            </a>
            <button
              type="button"
              className="icon-btn mobile-toggle"
              onClick={() => setMobileOpen((current) => !current)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              <IconSwap
                state={mobileOpen ? "b" : "a"}
                a={<Menu size={16} />}
                b={<Close size={16} />}
              />
            </button>
          </div>
        </div>
      </header>

      <PanelReveal open={mobileOpen} className="mobile-nav">
        <div className="mobile-nav__head">
          <span className="eyebrow">Index</span>
          <span className="mono muted">Menu / 05</span>
        </div>
        <nav className="mobile-nav__links" aria-label="Mobile">
          <a className="mobile-nav__link" href="#work" onClick={closeMobile}>
            Work <small>01</small>
          </a>
          <a className="mobile-nav__link" href="#about" onClick={closeMobile}>
            About <small>02</small>
          </a>
          <a className="mobile-nav__link" href="#experience" onClick={closeMobile}>
            Experience <small>03</small>
          </a>
          <a className="mobile-nav__link" href="#contact" onClick={closeMobile}>
            Contact <small>04</small>
          </a>
          <Link className="mobile-nav__link" href="/motion" onClick={closeMobile}>
            Motion lab <small>05</small>
          </Link>
        </nav>
        <div className="mobile-nav__foot">
          <a className="btn btn--accent" href={`mailto:${site.email}`}>
            Email me
          </a>
          <a className="btn btn--ghost" href="#work" onClick={closeMobile}>
            See the work
          </a>
        </div>
      </PanelReveal>
    </>
  );
}
