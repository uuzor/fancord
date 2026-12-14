"use client";

export function NotificationBadge({
  count,
  open,
}: {
  count: number;
  open: boolean;
}) {
  return (
    <span className="t-badge" data-open={open} aria-hidden={!open}>
      <span className="t-badge-dot">{count}</span>
    </span>
  );
}
