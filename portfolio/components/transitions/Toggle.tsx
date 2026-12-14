"use client";

import { useState } from "react";

export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
}) {
  const [initialised, setInitialised] = useState(false);

  return (
    <button
      type="button"
      className={`t-toggle${initialised ? " is-init" : ""}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      data-on={on}
      onClick={() => {
        setInitialised(true);
        onChange(!on);
      }}
    >
      <span className="t-toggle-thumb" />
    </button>
  );
}
