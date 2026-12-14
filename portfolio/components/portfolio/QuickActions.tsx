"use client";

import { PlusMenuMorph } from "@/components/transitions/PlusMenuMorph";
import { useToast } from "@/components/transitions/Toast";
import { ArrowRight, Copy, Github, Linkedin, Mail } from "@/components/icons";
import { site } from "@/lib/content";

export function QuickActions() {
  const { toast } = useToast();

  return (
    <PlusMenuMorph
      items={[
        {
          label: "Email Alex",
          href: `mailto:${site.email}`,
          icon: <Mail size={14} />,
        },
        {
          label: "Copy email",
          icon: <Copy size={14} />,
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(site.email);
              toast({ title: "Email copied", description: site.email });
            } catch {
              toast({ title: "Could not copy", description: "Use the contact form instead." });
            }
          },
        },
        {
          label: "GitHub",
          href: "https://github.com",
          icon: <Github size={14} />,
        },
        {
          label: "LinkedIn",
          href: "https://linkedin.com",
          icon: <Linkedin size={14} />,
        },
        {
          label: "Back to top",
          icon: <ArrowRight size={14} style={{ transform: "rotate(-90deg)" }} />,
          onClick: () => window.scrollTo({ top: 0, behavior: "smooth" }),
        },
      ]}
    />
  );
}
