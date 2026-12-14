"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/portfolio/ThemeToggle";
import { Accordion } from "@/components/transitions/Accordion";
import { AvatarGroup } from "@/components/transitions/AvatarGroup";
import { BannerStack } from "@/components/transitions/BannerStack";
import { CardResize } from "@/components/transitions/CardResize";
import { CheckboxCheck } from "@/components/transitions/CheckboxCheck";
import { DonutChart } from "@/components/transitions/DonutChart";
import { ErrorShake, type ErrorShakeHandle } from "@/components/transitions/ErrorShake";
import { IconSwap } from "@/components/transitions/IconSwap";
import { InputClear } from "@/components/transitions/InputClear";
import { LearnMore } from "@/components/transitions/LearnMore";
import { LikeButton } from "@/components/transitions/LikeButton";
import { MagneticSlider } from "@/components/transitions/MagneticSlider";
import { MatrixLoader } from "@/components/transitions/MatrixLoader";
import { MenuDropdown } from "@/components/transitions/MenuDropdown";
import { Modal } from "@/components/transitions/Modal";
import { NotificationBadge } from "@/components/transitions/NotificationBadge";
import { NumberPopIn } from "@/components/transitions/NumberPopIn";
import { PageSlide } from "@/components/transitions/PageSlide";
import { PanelReveal } from "@/components/transitions/PanelReveal";
import { PlusMenuMorph } from "@/components/transitions/PlusMenuMorph";
import { ReasoningStream } from "@/components/transitions/ReasoningStream";
import { ShimmerText } from "@/components/transitions/ShimmerText";
import { SkeletonReveal } from "@/components/transitions/SkeletonReveal";
import { SpinningCounter } from "@/components/transitions/SpinningCounter";
import { StreamingText } from "@/components/transitions/StreamingText";
import { SubtleNumber } from "@/components/transitions/SubtleNumber";
import { SuccessCheck } from "@/components/transitions/SuccessCheck";
import { TabsSliding } from "@/components/transitions/TabsSliding";
import { TextMorph } from "@/components/transitions/TextMorph";
import { TextSoftSwap } from "@/components/transitions/TextSoftSwap";
import { TextStatesSwap } from "@/components/transitions/TextStatesSwap";
import { TextsReveal } from "@/components/transitions/TextsReveal";
import { ThinkingStates } from "@/components/transitions/ThinkingStates";
import { TiltCard } from "@/components/transitions/TiltCard";
import { Toggle } from "@/components/transitions/Toggle";
import { Tooltip } from "@/components/transitions/Tooltip";
import { TodoReorder } from "@/components/transitions/TodoReorder";
import { useToast } from "@/components/transitions/Toast";
import {
  ArrowRight,
  Copy,
  FileText,
  Layers,
  Mail,
  Moon,
  Spark,
  Sun,
} from "@/components/icons";
import { collaborators, nowItems } from "@/lib/content";

function LabCard({
  number,
  name,
  description,
  children,
  wide = false,
  float = false,
}: {
  number: string;
  name: string;
  description: string;
  children: React.ReactNode;
  wide?: boolean;
  float?: boolean;
}) {
  return (
    <article className={`lab-card${wide ? " lab-card--wide" : ""}${float ? " lab-card--float" : ""}`}>
      <div className="lab-card__top">
        <span className="lab-card__num">{number}</span>
        <span className="lab-card__name">{name}</span>
      </div>
      <p className="lab-card__desc">{description}</p>
      <div className="lab-card__demo">{children}</div>
    </article>
  );
}

const DONUT_COLORS = ["#ff5c35", "#1d3bff", "#0f8a4b", "#e0b52a"];

const demoMenuItems = [
  { title: "Selected work", description: "Products and systems", href: "#", icon: <Layers size={13} /> },
  { title: "Motion system", description: "Every transition", href: "#", icon: <Spark size={13} /> },
  { title: "Case studies", description: "The long version", href: "#", icon: <FileText size={13} /> },
];

export function MotionLab() {
  const { toast } = useToast();
  const [resizeOpen, setResizeOpen] = useState(false);
  const [number, setNumber] = useState(1284);
  const [badge, setBadge] = useState(true);
  const [textState, setTextState] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [iconState, setIconState] = useState<"a" | "b">("a");
  const [check, setCheck] = useState(false);
  const [shake, setShake] = useState("");
  const [search, setSearch] = useState("Interface motion");
  const [loading, setLoading] = useState(true);
  const [skeletonKey, setSkeletonKey] = useState(0);
  const [tab, setTab] = useState<"ui" | "motion" | "systems">("ui");
  const [revealKey, setRevealKey] = useState(0);
  const [checked, setChecked] = useState(true);
  const [reel, setReel] = useState(2847);
  const [toggle, setToggle] = useState(true);
  const [morphIndex, setMorphIndex] = useState(0);
  const [softIndex, setSoftIndex] = useState(0);
  const [streamKey, setStreamKey] = useState(0);
  const [subtle, setSubtle] = useState(42);
  const [slider, setSlider] = useState(2);
  const [donutBig, setDonutBig] = useState(true);
  const error = useRef<ErrorShakeHandle>(null);

  const textStates = ["Processing", "Ready to ship", "In review"];
  const morphWords = ["Design Engineer", "Product Builder", "Systems Thinker"];
  const softWords = ["Calm interfaces", "Fast by default", "Built to last"];
  const reasonLines = useMemo(
    () => [
      <><span className="reason-key">read →</span> Open the brief. Notice the constraints.</>,
      <><span className="reason-key">think →</span> Map the system before the pixels.</>,
      <><span className="reason-key">build →</span> Prototype in the browser.</>,
      <><span className="reason-key">ship →</span> Cut scope until it is honest.</>,
    ],
    [],
  );
  const pageItems = useMemo(
    () => [
      { id: 1, content: <div className="lab-page"><strong>Page one</strong><p>Forward and back share one quiet slide.</p></div> },
      { id: 2, content: <div className="lab-page"><strong>Page two</strong><p>The container height tweens with card-resize.</p></div> },
    ],
    [],
  );
  const donutValues = useMemo(() => (donutBig ? [38, 24, 22, 16] : [52, 18, 20, 10]), [donutBig]);
  const donutColors = DONUT_COLORS;

  return (
    <div className="lab">
      <div className="shell">
        <div className="lab-head">
          <div>
            <Link className="nav-link" href="/" style={{ paddingLeft: 0 }}>
              ← Back to portfolio
            </Link>
            <h1 className="lab-title" style={{ marginTop: 18 }}>
              The <em>motion</em> lab.
            </h1>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 18 }}>
            <p className="lab-lede">
              All 38 transitions from transitions.dev, wired into real components. Every
              demo is the same code the portfolio uses, isolated for inspection.
            </p>
            <ThemeToggle />
          </div>
        </div>

        <div className="lab-grid">
          <LabCard number="01" name="Card resize" description="Tween a container's width or height when its layout state changes.">
            <div style={{ width: "100%", maxWidth: 260 }}>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setResizeOpen((open) => !open)}>
                {resizeOpen ? "Collapse card" : "Expand card"}
              </button>
              <CardResize open={resizeOpen}>
                <div className="lab-copy">
                  This block grows from zero to its natural height. The same recipe drives
                  the experience page container in the portfolio.
                </div>
              </CardResize>
            </div>
          </LabCard>

          <LabCard number="02" name="Number pop-in" description="Changed digits swap on a 3D drum with a spring.">
            <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
              <span className="lab-number">
                <NumberPopIn value={number} />
              </span>
              <div className="lab-row">
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setNumber((value) => value - 7)}>
                  −7
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setNumber((value) => value + 1)}>
                  +1
                </button>
              </div>
            </div>
          </LabCard>

          <LabCard number="03" name="Notification badge" description="A dot slides onto the trigger and pops open.">
            <button type="button" className="icon-btn" style={{ position: "relative" }} onClick={() => setBadge((open) => !open)} aria-label="Toggle badge">
              <Mail size={17} />
              <NotificationBadge count={3} open={badge} />
            </button>
          </LabCard>

          <LabCard number="04" name="Text states swap" description="Swap text in place with a blurred up-and-down move.">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTextState((index) => (index + 1) % textStates.length)}>
              <TextStatesSwap text={textStates[textState]} />
            </button>
          </LabCard>

          <LabCard number="05" name="Menu dropdown" description="Origin-aware open and close, anchored to the trigger." float>
            <MenuDropdown label="Open menu" items={demoMenuItems} />
          </LabCard>

          <LabCard number="06" name="Modal open / close" description="A scale-up dialog with a softer scale-down on close.">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setModalOpen(true)}>
              Open modal
            </button>
          </LabCard>

          <LabCard number="07" name="Panel reveal" description="A panel slides into the region with a cross-blur.">
            <div style={{ width: "100%" }}>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPanelOpen((open) => !open)}>
                {panelOpen ? "Hide panel" : "Reveal panel"}
              </button>
              <PanelReveal open={panelOpen}>
                <div className="lab-panel">Panel content arrives from below, blurred and quiet.</div>
              </PanelReveal>
            </div>
          </LabCard>

          <LabCard number="08" name="Page side-by-side" description="Forward and back page transitions, side by side.">
            <div style={{ width: "100%" }}>
              <div className="lab-row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                <span className="mono muted">0{page} / 02</span>
                <div className="lab-row">
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setPage(1)}>
                    1
                  </button>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setPage(2)}>
                    2
                  </button>
                </div>
              </div>
              <PageSlide pages={pageItems} active={page} />
            </div>
          </LabCard>

          <LabCard number="09" name="Icon swap" description="Scale and blur between two icons.">
            <button type="button" className="icon-btn" onClick={() => setIconState((state) => (state === "a" ? "b" : "a"))} aria-label="Swap icon">
              <IconSwap state={iconState} a={<Sun size={18} />} b={<Moon size={18} />} />
            </button>
          </LabCard>

          <LabCard number="10" name="Success check" description="Fade, rotate, blur, bob, and SVG path draw.">
            <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
              <span style={{ color: "var(--accent)" }}>
                <SuccessCheck show={check} />
              </span>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setCheck((value) => !value)}>
                {check ? "Hide check" : "Show check"}
              </button>
            </div>
          </LabCard>

          <LabCard number="11" name="Avatar group hover" description="The hovered avatar springs up; neighbours follow with falloff.">
            <AvatarGroup items={collaborators} />
          </LabCard>

          <LabCard number="12" name="Error state shake" description="A short multi-segment shake plus a message reveal.">
            <div style={{ width: "100%" }}>
              <ErrorShake ref={error} className="field" message="Please enter a valid email address">
                <input value={shake} onChange={(event) => setShake(event.target.value)} placeholder="you@company.com" />
              </ErrorShake>
              <button type="button" className="btn btn--sm btn--ghost" style={{ marginTop: 10 }} onClick={() => error.current?.shake()}>
                Trigger error
              </button>
            </div>
          </LabCard>

          <LabCard number="13" name="Input clear" description="A word-aware glow dissolves the value, then the placeholder returns.">
            <div className="search" style={{ width: "100%" }}>
              <InputClear value={search} onChange={setSearch} onClear={() => setSearch("")} placeholder="Search" />
            </div>
          </LabCard>

          <LabCard number="14" name="Skeleton loader" description="A pulse holds the space, then the content cross-fades in.">
            <div style={{ width: "100%" }}>
              <SkeletonReveal
                key={skeletonKey}
                loading={loading}
                height={96}
                skeleton={
                  <div className="skeleton-media" style={{ position: "relative", inset: "auto" }}>
                    <div className="skeleton-media__bar skeleton-media__bar--short" />
                    <div className="skeleton-media__bar skeleton-media__bar--wide" />
                    <div className="skeleton-media__bar skeleton-media__bar--short" />
                  </div>
                }
              >
                <div className="lab-copy" style={{ height: 96, display: "grid", alignContent: "center" }}>
                  Content revealed after the pulse.
                </div>
              </SkeletonReveal>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                style={{ marginTop: 10 }}
                onClick={() => {
                  setLoading(true);
                  setSkeletonKey((key) => key + 1);
                  window.setTimeout(() => setLoading(false), 1000);
                }}
              >
                Replay
              </button>
            </div>
          </LabCard>

          <LabCard number="15" name="Shimmer text" description="A gradient band sweeps across the glyphs.">
            <ShimmerText text="Planning next moves" />
          </LabCard>

          <LabCard number="16" name="Tabs sliding" description="A pill indicator glides between measured tabs.">
            <TabsSliding
              items={[
                { value: "ui" as const, label: "UI" },
                { value: "motion" as const, label: "Motion" },
                { value: "systems" as const, label: "Systems" },
              ]}
              value={tab}
              onChange={setTab}
            />
          </LabCard>

          <LabCard number="17" name="Tooltip" description="A shared bubble that travels between triggers." float>
            <Tooltip label="Copy link">
              <button type="button" className="btn btn--ghost btn--sm">
                <Copy size={13} /> Hover me
              </button>
            </Tooltip>
          </LabCard>

          <LabCard number="18" name="Texts reveal" description="Lines stagger in with blur and distance." wide>
            <div style={{ display: "grid", gap: 10, width: "100%" }}>
              <TextsReveal
                key={revealKey}
                lines={[
                  <strong key="a">Interfaces that feel inevitable.</strong>,
                  <span key="b">A second line, held back by one stagger step.</span>,
                ]}
              />
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setRevealKey((key) => key + 1)}>
                Replay reveal
              </button>
            </div>
          </LabCard>

          <LabCard number="19" name="Card hover tilt" description="Pointer-tracked 3D tilt with a soft glare.">
            <TiltCard max={12}>
              <div className="lab-tilt-card">
                <span className="mono muted">Tilt me</span>
                <strong>Cursor-tracked glare</strong>
              </div>
            </TiltCard>
          </LabCard>

          <LabCard number="20" name="Plus → menu morph" description="A circular plus becomes a rounded action panel.">
            <div className="lab-quick">
              <PlusMenuMorph
                items={[
                  { label: "Email", icon: <Mail size={14} />, href: "#" },
                  { label: "Copy link", icon: <Copy size={14} />, onClick: () => toast({ title: "Copied" }) },
                ]}
              />
            </div>
          </LabCard>

          <LabCard number="21" name="Accordion" description="Grid-row expansion with a chevron flip." wide>
            <div style={{ width: "100%" }}>
              <Accordion
                items={[
                  { title: "Design systems", meta: "2022 — Now", content: <p>Tokens, components, docs, and the contribution model.</p> },
                  { title: "Product engineering", meta: "2019 — 2022", content: <p>Shipping the interface and the system behind it.</p> },
                ]}
              />
            </div>
          </LabCard>

          <LabCard number="22" name="Toast" description="A quiet notification that opens and closes on its own.">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => toast({ title: "Saved", description: "The toast closes itself in a few seconds." })}
            >
              Show toast
            </button>
          </LabCard>

          <LabCard number="23" name="Like button" description="A heart fill, pop, and eight-particle burst.">
            <LikeButton count={184} />
          </LabCard>

          <LabCard number="24" name="Learn more hover" description="The chevron arms spread as the arrow shifts.">
            <LearnMore>Learn more</LearnMore>
          </LabCard>

          <LabCard number="25" name="Checkbox check" description="The check draws itself on; unchecking retracts it.">
            <div className="lab-row">
              <CheckboxCheck checked={checked} onChange={setChecked} label="Toggle checkbox" />
              <span className="mono muted">{checked ? "checked" : "unchecked"}</span>
            </div>
          </LabCard>

          <LabCard number="26" name="Spinning counter" description="Digits roll on a drum and spring into place.">
            <div style={{ display: "grid", gap: 10, justifyItems: "center" }}>
              <span className="lab-number">
                <SpinningCounter value={reel} />
              </span>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setReel((value) => value + 1)}>
                Add a star
              </button>
            </div>
          </LabCard>

          <LabCard number="27" name="Toggle" description="A springy switch with a small overshoot.">
            <div className="lab-row">
              <Toggle on={toggle} onChange={setToggle} label="Toggle demo" />
              <span className="mono muted">{toggle ? "on" : "off"}</span>
            </div>
          </LabCard>

          <LabCard number="28" name="Thinking states" description="A shimmering status line cycles through states.">
            <ThinkingStates states={["Thinking…", "Reading the brief", "Sketching the system", "Writing the diff"]} />
          </LabCard>

          <LabCard number="29" name="Reasoning stream" description="A transcript scrolls up with a masked edge fade." wide>
            <div className="reason" style={{ width: "100%", height: 180 }}>
              <ReasoningStream lines={reasonLines} />
            </div>
          </LabCard>

          <LabCard number="30" name="Streaming text" description="Words resolve one at a time with a soft blur." wide>
            <div style={{ display: "grid", gap: 10, width: "100%" }}>
              <StreamingText
                key={streamKey}
                text="The interface should feel like it was always there. Motion is how you get out of the way."
                replayKey={streamKey}
              />
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setStreamKey((key) => key + 1)}>
                Replay stream
              </button>
            </div>
          </LabCard>

          <LabCard number="31" name="Matrix dot loader" description="Sixteen dots pulse on a shared cycle with per-variant delays." wide>
            <div className="lab-row" style={{ gap: 28 }}>
              {(["scan", "twinkle", "orbit", "pulse"] as const).map((variant) => (
                <div key={variant} style={{ display: "grid", gap: 8, justifyItems: "center" }}>
                  <MatrixLoader variant={variant} rounded />
                  <span className="mono muted">{variant}</span>
                </div>
              ))}
            </div>
          </LabCard>

          <LabCard number="32" name="Banner stacking" description="New banners arrive in front; older ones step back." wide>
            <div style={{ width: "100%" }}>
              <BannerStack
                initial={[
                  { title: "Encore fan clubs are live", meta: "2 days ago" },
                  { title: "Aevum Pay v2 published", meta: "1 week ago" },
                  { title: "Speaking at Interface Craft", meta: "3 weeks ago" },
                ]}
              />
            </div>
          </LabCard>

          <LabCard number="33" name="Text morph" description="Shared letters stay put; the changing part cross-blurs.">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMorphIndex((index) => (index + 1) % morphWords.length)}>
              <TextMorph text={morphWords[morphIndex]} />
            </button>
          </LabCard>

          <LabCard number="34" name="Text swap soft" description="Old and new text cross-blur in the same spot.">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSoftIndex((index) => (index + 1) % softWords.length)}>
              <TextSoftSwap text={softWords[softIndex]} />
            </button>
          </LabCard>

          <LabCard number="35" name="Donut chart" description="Ring sectors morph to new values with rounded corners.">
            <div style={{ display: "grid", gap: 10, justifyItems: "center" }}>
              <DonutChart values={donutValues} colors={donutColors} />
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setDonutBig((big) => !big)}>
                Morph shares
              </button>
            </div>
          </LabCard>

          <LabCard number="36" name="Number subtle change" description="Changed digits cross-fade in place, up or down.">
            <div style={{ display: "grid", gap: 10, justifyItems: "center" }}>
              <span className="lab-number">
                <SubtleNumber value={subtle} />
              </span>
              <div className="lab-row">
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSubtle((value) => value - 1)}>
                  −1
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSubtle((value) => value + 1)}>
                  +1
                </button>
              </div>
            </div>
          </LabCard>

          <LabCard number="37" name="To-do reorder" description="Pointer drag lifts a row; the DOM commits on drop." wide>
            <div style={{ width: "100%" }}>
              <TodoReorder items={nowItems} />
            </div>
          </LabCard>

          <LabCard number="38" name="Magnetic slider" description="The thumb tracks the finger, then snaps to the nearest stop.">
            <div style={{ width: "100%" }}>
              <MagneticSlider
                stops={["Off", "Low", "Medium", "High", "Max"]}
                index={slider}
                onChange={setSlider}
                label="Magnetic slider demo"
              />
              <div className="budget__stops" style={{ marginTop: 10 }}>
                <span>Off</span>
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
                <span>Max</span>
              </div>
            </div>
          </LabCard>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} kicker="Demo / 06" title="A modal, but calmer">
        <p className="modal-copy">
          The panel scales from 0.96 to 1 on open, then dips back on close. The backdrop
          fades independently, and Escape closes the dialog.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn--accent" onClick={() => setModalOpen(false)}>
            Close it <ArrowRight size={14} />
          </button>
        </div>
      </Modal>

    </div>
  );
}
