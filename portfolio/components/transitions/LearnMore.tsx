"use client";

import type { ReactNode } from "react";

export function LearnMore({
  children = "Learn more",
  onClick,
  className = "",
  href,
}: {
  children?: ReactNode;
  onClick?: () => void;
  className?: string;
  href?: string;
}) {
  const content = (
    <>
      {children}
      <span className="t-learn-chevron">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path
            className="t-learn-arm t-learn-arm-top"
            d="M6 4L10 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            className="t-learn-arm t-learn-arm-bot"
            d="M10 8L6 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </>
  );

  if (href) {
    return (
      <a className={`t-learn learn-more ${className}`} href={href}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" className={`t-learn learn-more ${className}`} onClick={onClick}>
      {content}
    </button>
  );
}
