"use client";

import { useRef, useState } from "react";
import { SectionHeading } from "@/components/portfolio/SectionHeading";
import { CopyEmail } from "@/components/portfolio/CopyEmail";
import { BannerStack } from "@/components/transitions/BannerStack";
import { CheckboxCheck } from "@/components/transitions/CheckboxCheck";
import { ErrorShake, type ErrorShakeHandle } from "@/components/transitions/ErrorShake";
import { MagneticSlider } from "@/components/transitions/MagneticSlider";
import { MatrixLoader } from "@/components/transitions/MatrixLoader";
import { SuccessCheck } from "@/components/transitions/SuccessCheck";
import { useToast } from "@/components/transitions/Toast";
import { ArrowRight } from "@/components/icons";
import { budgetStops, site, updates } from "@/lib/content";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(true);
  const [budget, setBudget] = useState(2);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const error = useRef<ErrorShakeHandle>(null);
  const { toast } = useToast();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!EMAIL.test(email)) {
      error.current?.shake();
      toast({ title: "Check the email", description: "That address does not look quite right." });
      return;
    }
    setSending(true);
    window.setTimeout(() => {
      setSending(false);
      setSent(true);
      toast({
        title: "Brief sent",
        description: `Thanks ${name.split(" ")[0] || "there"} — I will reply within two days.`,
      });
    }, 1400);
  };

  const reset = () => {
    setSent(false);
    setName("");
    setEmail("");
    setMessage("");
    setConsent(true);
  };

  return (
    <section className="section contact-section" id="contact">
      <div className="shell">
        <SectionHeading
          index="05"
          label="Contact / Start something"
          title={[
            <>Have a problem</>,
            <>
              worth <em>solving?</em>
            </>,
          ]}
          lede="A short brief is enough. Tell me what you are making, what is in the way, and what a good outcome looks like. I will reply within two working days."
        />

        <div className="contact-layout">
          <div className="contact-copy">
            <h2 className="contact-big">
              Let&apos;s make
              <br />
              something <em>good.</em>
            </h2>
            <p className="section-lede">
              I take on two or three projects at a time. Product design, front-end
              architecture, design systems, or a focused sprint to unstick a team.
            </p>

            <div className="contact-meta">
              <div className="contact-meta__row">
                <span className="contact-meta__k">Email</span>
                <span className="contact-meta__v">
                  <CopyEmail showAddress />
                </span>
              </div>
              <div className="contact-meta__row">
                <span className="contact-meta__k">Based in</span>
                <span className="contact-meta__v">{site.location}</span>
              </div>
              <div className="contact-meta__row">
                <span className="contact-meta__k">Response</span>
                <span className="contact-meta__v">Within 2 working days</span>
              </div>
              <div className="contact-meta__row">
                <span className="contact-meta__k">Booking</span>
                <span className="contact-meta__v">Q2 2026 · 2 slots</span>
              </div>
            </div>

            <div style={{ marginTop: 26 }}>
              <BannerStack initial={updates} />
            </div>
          </div>

          <form className="contact-form" onSubmit={submit} noValidate>
            <div className="form-row">
              <label className="field">
                <span className="field__label">Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  required
                />
              </label>

              <div className="field">
                <label className="field__label" htmlFor="contact-email">
                  Email <span>required</span>
                </label>
                <ErrorShake ref={error} message="Please enter a valid email address">
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    autoComplete="email"
                  />
                </ErrorShake>
              </div>
            </div>

            <label className="field">
              <span className="field__label">
                The brief <span>a few lines is fine</span>
              </span>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="What are you building, and where is it stuck?"
                required
              />
            </label>

            <div className="budget">
              <div className="budget__head">
                <span className="budget__label">Engagement</span>
                <span className="budget__value">
                  {budgetStops[budget].label} · {budgetStops[budget].value}
                </span>
              </div>
              <MagneticSlider
                stops={budgetStops.map((stop) => stop.label)}
                index={budget}
                onChange={setBudget}
                label="Project engagement size"
              />
              <div className="budget__stops">
                {budgetStops.map((stop) => (
                  <span key={stop.label}>{stop.value}</span>
                ))}
              </div>
            </div>

            <div className="check-row">
              <CheckboxCheck
                checked={consent}
                onChange={setConsent}
                label="Send me occasional notes about interface craft"
              />
              <span>
                Send me occasional notes about interface craft. No newsletter, no cadence —
                just the rare thing worth sharing.
              </span>
            </div>

            <div className="form-foot">
              <span className="form-foot__note">
                This demo form validates, shakes, and checks in the browser only.
              </span>
              <button type="submit" className="btn btn--accent submit-btn" disabled={sending}>
                {sending ? <MatrixLoader variant="twinkle" rounded /> : null}
                {sending ? "Sending" : "Send the brief"}
                {!sending ? <ArrowRight size={14} /> : null}
              </button>
            </div>

            {sent ? (
              <div className="form-success">
                <SuccessCheck show={sent} />
                <h3 className="form-success__title">Brief received.</h3>
                <p className="form-success__copy">
                  Thanks {name.split(" ")[0] || "there"}. I will read it properly and reply
                  within two working days.
                </p>
                <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
                  Send another
                </button>
              </div>
            ) : null}
          </form>
        </div>
      </div>
    </section>
  );
}
