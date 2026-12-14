"use client";

export function PanelReveal({
  open,
  children,
  className = "",
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`t-panel-slide ${className}`} data-open={open} aria-hidden={!open}>
      {children}
    </div>
  );
}
