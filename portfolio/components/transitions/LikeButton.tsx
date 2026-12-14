"use client";

import { useEffect, useState } from "react";
import { Heart } from "@/components/icons";

const PARTICLES = Array.from({ length: 8 }, (_, index) => {
  const angle = (index / 8) * Math.PI * 2 + Math.PI / 8;
  return {
    px: Math.cos(angle) * 20,
    py: Math.sin(angle) * 20,
    size: index % 2 === 0 ? 1 : 0.7,
    delay: index * 18,
  };
});

export function LikeButton({
  count,
  defaultLiked = false,
  label = "Appreciate this project",
}: {
  count: number;
  defaultLiked?: boolean;
  label?: string;
}) {
  const [liked, setLiked] = useState(defaultLiked);
  const [bursting, setBursting] = useState(false);

  useEffect(() => {
    if (!bursting) return;
    const timer = window.setTimeout(() => setBursting(false), 700);
    return () => window.clearTimeout(timer);
  }, [bursting]);

  return (
    <button
      type="button"
      className={`t-like like${bursting ? " is-bursting" : ""}`}
      data-liked={liked}
      aria-pressed={liked}
      aria-label={label}
      onClick={() => {
        setLiked((current) => {
          if (!current) setBursting(true);
          return !current;
        });
      }}
    >
      <span className="t-like-icon">
        <svg className="t-like-heart" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
        </svg>
      </span>
      <span className="t-like-particles" aria-hidden="true">
        {PARTICLES.map((particle, index) => (
          <i
            key={index}
            style={
              {
                "--px": `${particle.px}px`,
                "--py": `${particle.py}px`,
                "--psize": particle.size,
                "--pdelay": `${particle.delay}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
      <span>{liked ? count + 1 : count}</span>
      <span className="sr-only">likes</span>
    </button>
  );
}
