import type { Metadata } from "next";
import { MotionLab } from "@/components/portfolio/MotionLab";

export const metadata: Metadata = {
  title: "Motion lab — Alex Rivera",
  description: "All 38 transitions from transitions.dev, isolated and interactive.",
};

export default function MotionPage() {
  return (
    <main>
      <MotionLab />
    </main>
  );
}
