"use client";

import { useState } from "react";
import { TextStatesSwap } from "@/components/transitions/TextStatesSwap";
import { useToast } from "@/components/transitions/Toast";
import { site } from "@/lib/content";

export function CopyEmail({
  className = "",
  showAddress = false,
}: {
  className?: string;
  showAddress?: boolean;
}) {
  const [label, setLabel] = useState("Copy email");
  const { toast } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setLabel("Copied");
      toast({ title: "Email copied", description: site.email });
      window.setTimeout(() => setLabel("Copy email"), 2200);
    } catch {
      toast({ title: "Could not copy", description: "Select the address instead." });
    }
  };

  return (
    <button type="button" className={`copy-email ${className}`} onClick={copy}>
      {showAddress ? `${site.email} — ` : null}
      <TextStatesSwap text={label} />
    </button>
  );
}
