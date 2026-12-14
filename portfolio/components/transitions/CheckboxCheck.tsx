"use client";

export function CheckboxCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className="t-check"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <svg viewBox="0 0 10.1668 10.1668" aria-hidden="true">
        <path d="M1 5.52L3.92 9.17L9.17 1" pathLength={15} />
      </svg>
    </button>
  );
}
