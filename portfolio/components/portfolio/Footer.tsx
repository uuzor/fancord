"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Github, Linkedin, Mail, XSocial } from "@/components/icons";
import { MatrixLoader } from "@/components/transitions/MatrixLoader";
import { SubtleNumber } from "@/components/transitions/SubtleNumber";
import { Toggle } from "@/components/transitions/Toggle";
import { Tooltip } from "@/components/transitions/Tooltip";
import { site } from "@/lib/content";

function SocialIcon({ name }: { name: "github" | "linkedin" | "x" | "mail" }) {
  if (name === "github") return <Github size={15} />;
  if (name === "linkedin") return <Linkedin size={15} />;
  if (name === "x") return <XSocial size={15} />;
  return <Mail size={15} />;
}

function clockParts() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: site.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function Footer() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [minutes, setMinutes] = useState(0);

  useEffect(() => {
    const stored = window.localStorage.getItem("portfolio-reduce-motion") === "true";
    setReduceMotion(stored);
    document.documentElement.dataset.reduceMotion = String(stored);
    setMinutes(clockParts());
    const timer = window.setInterval(() => setMinutes(clockParts()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleMotion = (on: boolean) => {
    setReduceMotion(on);
    document.documentElement.dataset.reduceMotion = String(on);
    window.localStorage.setItem("portfolio-reduce-motion", String(on));
  };

  const clock = (value: number) => {
    const hour = Math.floor(value / 60)
      .toString()
      .padStart(2, "0");
    const minute = (value % 60).toString().padStart(2, "0");
    return `${hour}:${minute}`;
  };

  return (
    <footer className="footer" id="footer">
      <div className="shell">
        <div className="footer-top">
          <a className="footer-cta footer-cta__link" href="#contact">
            <span>
              Let&apos;s work <em>together.</em>
            </span>
            <ArrowUpRight size={34} />
          </a>
          <div style={{ maxWidth: 280 }}>
            <p className="section-lede" style={{ marginTop: 0 }}>
              Two slots open for Q2 2026. If the problem is interesting, I will make time.
            </p>
          </div>
        </div>

        <div className="footer-grid">
          <div>
            <div className="footer-col__title">Sitemap</div>
            <div className="footer-col__links">
              <a className="footer-link" href="#work">
                Work
              </a>
              <a className="footer-link" href="#about">
                About
              </a>
              <a className="footer-link" href="#experience">
                Experience
              </a>
              <Link className="footer-link" href="/motion">
                Motion lab <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          <div>
            <div className="footer-col__title">Elsewhere</div>
            <div className="footer-socials">
              {site.socials.map((social) => (
                <Tooltip key={social.label} label={social.label}>
                  <a
                    className="footer-social"
                    href={social.href}
                    target={social.href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    aria-label={social.label}
                  >
                    <SocialIcon name={social.icon} />
                  </a>
                </Tooltip>
              ))}
            </div>
          </div>

          <div>
            <div className="footer-col__title">Currently</div>
            <div className="footer-col__links">
              <span className="footer-link">Designing the Encore system</span>
              <span className="footer-link">Reading the View Transitions spec</span>
              <span className="footer-link" style={{ gap: 8 }}>
                <MatrixLoader variant="orbit" rounded />
                Open to work
              </span>
            </div>
          </div>

          <div>
            <div className="footer-col__title">Local time</div>
            <div className="footer-col__links">
              <span className="footer-clock">
                <SubtleNumber value={minutes} format={clock} />
                <span className="muted">· {site.location}</span>
              </span>
              <span className="footer-link">UTC+0 / WET</span>
              <span className="footer-link">Remote, EU hours</span>
            </div>
          </div>
        </div>

        <div className="footer-wordmark" aria-hidden="true">
          Alex Rivera<span>®</span>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom__left">
            <span>© {new Date().getFullYear()} Alex Rivera</span>
            <span>Built with Next.js + transitions.dev</span>
          </div>
          <div className="footer-bottom__right">
            <label className="motion-toggle">
              Reduce motion
              <Toggle on={reduceMotion} onChange={toggleMotion} label="Reduce motion" />
            </label>
            <span className="footer-matrix">
              <MatrixLoader variant="scan" rounded />
              Motion system online
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
