import PixelIcon from "./PixelIcon";

const SECTIONS = [
  { href: "#feed", icon: "message", label: "Feed" },
  { href: "#exclusive", icon: "lock", label: "Exclusive" },
  { href: "#tickets", icon: "ticket", label: "Tickets" },
  { href: "#rewards", icon: "gift", label: "Rewards" },
  { href: "#discussions", icon: "user", label: "Discussions" },
  { href: "#membership", icon: "crown", label: "Membership" },
];

export default function ClubSectionNav() {
  return (
    <nav className="no-scrollbar sticky top-0 z-20 flex gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#08080a]/90 px-4 py-2.5 pr-28 backdrop-blur sm:px-6 lg:hidden">
      {SECTIONS.map((section) => (
        <a
          key={section.href}
          href={section.href}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.05] px-3 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-white/[0.07] transition-colors hover:text-foreground"
        >
          <PixelIcon name={section.icon} size={11} />
          {section.label}
        </a>
      ))}
    </nav>
  );
}