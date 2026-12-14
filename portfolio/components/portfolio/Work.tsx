"use client";

import { useEffect, useMemo, useState } from "react";
import { SectionHeading } from "@/components/portfolio/SectionHeading";
import { CardResize } from "@/components/transitions/CardResize";
import { InputClear } from "@/components/transitions/InputClear";
import { LearnMore } from "@/components/transitions/LearnMore";
import { LikeButton } from "@/components/transitions/LikeButton";
import { MatrixLoader } from "@/components/transitions/MatrixLoader";
import { Modal } from "@/components/transitions/Modal";
import { SkeletonReveal } from "@/components/transitions/SkeletonReveal";
import { TabsSliding } from "@/components/transitions/TabsSliding";
import { TiltCard } from "@/components/transitions/TiltCard";
import { Tooltip } from "@/components/transitions/Tooltip";
import { ArrowUpRight, Plus } from "@/components/icons";
import { categories, projects, type Project } from "@/lib/content";

type Category = (typeof categories)[number];

function ProjectCard({
  project,
  loading,
  expanded,
  onExpand,
  onOpen,
}: {
  project: Project;
  loading: boolean;
  expanded: boolean;
  onExpand: () => void;
  onOpen: () => void;
}) {
  return (
    <TiltCard className="project-tilt" max={7}>
      <article className="project-card">
        <div
          className="project-media"
          style={{ "--project-bg": `linear-gradient(140deg, color-mix(in srgb, ${project.accent} 34%, var(--surface)), var(--surface))` } as React.CSSProperties}
        >
          <SkeletonReveal
            loading={loading}
            height={188}
            skeleton={
              <div className="skeleton-media">
                <div className="skeleton-media__bar skeleton-media__bar--short" />
                <div className="skeleton-media__bar skeleton-media__bar--wide" />
                <div className="skeleton-media__bar skeleton-media__bar--short" />
              </div>
            }
          >
            <span className="project-media__index">
              {project.category} / {project.year}
            </span>
            <span className="project-media__word">{project.word}</span>
            <span className="project-media__badge chip chip--accent">{project.category}</span>
          </SkeletonReveal>
        </div>

        <div className="project-body">
          <div className="project-topline">
            <h3 className="project-title">
              <button type="button" onClick={onOpen}>
                {project.title}
              </button>
            </h3>
            <span className="project-year">{project.year}</span>
          </div>
          <p className="project-desc">{project.description}</p>

          <div className="project-tags">
            {project.tags.slice(0, 3).map((tag) => (
              <Tooltip key={tag} label={`${tag} · used in ${project.title}`}>
                <span className="chip">{tag}</span>
              </Tooltip>
            ))}
          </div>

          <CardResize open={expanded} className="project-details">
            <div className="project-details__inner">
              {project.facts.map((fact) => (
                <div key={fact.label}>
                  <div className="project-details__label">{fact.label}</div>
                  <div className="project-details__value">{fact.value}</div>
                </div>
              ))}
            </div>
          </CardResize>

          <div className="project-actions">
            <div className="project-actions__left">
              <LikeButton count={project.likes} label={`Appreciate ${project.title}`} />
              <button
                type="button"
                className="expand-btn"
                aria-expanded={expanded}
                onClick={onExpand}
              >
                <Plus size={11} /> Details
              </button>
            </div>
            <LearnMore onClick={onOpen}>Case study</LearnMore>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}

export function Work() {
  const [category, setCategory] = useState<Category>("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [visible, setVisible] = useState(4);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    setLoading(true);
    setVisible(4);
    const timer = window.setTimeout(() => setLoading(false), 520);
    return () => window.clearTimeout(timer);
  }, [category, query]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      const inCategory = category === "All" || project.category === category;
      const inQuery =
        !needle ||
        project.title.toLowerCase().includes(needle) ||
        project.description.toLowerCase().includes(needle) ||
        project.tags.some((tag) => tag.toLowerCase().includes(needle));
      return inCategory && inQuery;
    });
  }, [category, query]);

  const shown = filtered.slice(0, visible);

  const loadMore = () => {
    setLoadingMore(true);
    window.setTimeout(() => {
      setVisible((current) => current + 2);
      setLoadingMore(false);
    }, 650);
  };

  return (
    <section className="section" id="work">
      <div className="shell">
        <SectionHeading
          index="01"
          label="Work / Selected projects"
          title={[
            <>Products, systems,</>,
            <>
              and <em>experiments.</em>
            </>,
          ]}
          lede="Six pieces of work across payments, identity, commerce, and developer tools — each designed and built end to end."
        />

        <div className="work-toolbar">
          <div className="work-toolbar__left">
            <TabsSliding
              items={categories.map((item) => ({ value: item, label: item }))}
              value={category}
              onChange={setCategory}
            />
            <div className="search">
              <InputClear
                value={query}
                onChange={setQuery}
                onClear={() => setQuery("")}
                placeholder="Search projects"
                ariaLabel="Search projects"
              />
            </div>
          </div>
          <span className="work-toolbar__meta">
            {filtered.length.toString().padStart(2, "0")} of {projects.length.toString().padStart(2, "0")} projects
          </span>
        </div>

        <div className="project-grid project-grid--v2">
          {shown.map((project) => (
            <ProjectCard
              key={project.slug}
              project={project}
              loading={loading}
              expanded={expanded === project.slug}
              onExpand={() => setExpanded((current) => (current === project.slug ? null : project.slug))}
              onOpen={() => setSelected(project)}
            />
          ))}

          {shown.length === 0 ? (
            <div className="work-empty">
              <strong>Nothing here yet.</strong>
              Try a different filter or clear the search.
            </div>
          ) : null}
        </div>

        {visible < filtered.length ? (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 26 }}>
            <button type="button" className="btn btn--ghost" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? <MatrixLoader variant="twinkle" rounded /> : <Plus size={13} />}
              {loadingMore ? "Loading" : "Load more work"}
            </button>
          </div>
        ) : null}
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        kicker={selected ? `${selected.category} / ${selected.year}` : undefined}
        title={selected?.title ?? ""}
      >
        {selected ? (
          <>
            <div
              className="modal-hero"
              style={{ "--project-bg": `linear-gradient(140deg, color-mix(in srgb, ${selected.accent} 34%, var(--surface)), var(--surface))` } as React.CSSProperties}
            >
              <span className="modal-hero__word">{selected.word}</span>
            </div>
            <p className="modal-copy">{selected.longDescription}</p>
            <div className="modal-facts">
              {selected.facts.map((fact) => (
                <div key={fact.label}>
                  <div className="modal-fact__k">{fact.label}</div>
                  <div className="modal-fact__v">{fact.value}</div>
                </div>
              ))}
            </div>
            <div className="modal-tags">
              {selected.tags.map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </div>
            <div className="modal-actions">
              <a className="btn btn--accent" href="#contact" onClick={() => setSelected(null)}>
                Talk about this <ArrowUpRight size={14} />
              </a>
              {selected.href ? (
                <a className="btn btn--ghost" href={selected.href} target="_blank" rel="noreferrer">
                  Visit project <ArrowUpRight size={14} />
                </a>
              ) : null}
            </div>
          </>
        ) : null}
      </Modal>
    </section>
  );
}
