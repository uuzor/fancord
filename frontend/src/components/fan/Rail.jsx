import { Link } from "@tanstack/react-router";
import PixelIcon from "./PixelIcon";
import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/", icon: "compass", label: "Explore clubs", active: "explore" },
  { to: "/feed", icon: "message", label: "Fan feed", active: "feed" },
  { to: "/events", icon: "ticket", label: "Tickets", active: "events" },
  { to: "/connect", icon: "user", label: "Wallet", active: "wallet" },
];

export default function Rail({ active = "explore" }) {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col items-center gap-2 border-r border-white/[0.06] bg-[#08080a] py-4 md:flex">
      <Link
        to="/"
        aria-label="Encore home"
        className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-indigo-700 text-white shadow-[0_10px_26px_-12px_rgba(124,92,255,0.9)] ring-1 ring-inset ring-white/20 transition-transform duration-200 hover:-translate-y-0.5"
      >
        <PixelIcon name="sparkle" size={18} />
      </Link>

      <nav className="mt-3 flex flex-col items-center gap-1.5">
        {LINKS.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            aria-label={link.label}
            className={cn(
              "grid size-10 place-items-center rounded-xl ring-1 ring-inset transition-colors",
              active === link.active
                ? "bg-white/[0.07] text-foreground ring-white/10"
                : "text-muted-foreground ring-transparent hover:text-foreground"
            )}
          >
            <PixelIcon name={link.icon} size={18} />
          </Link>
        ))}
      </nav>
    </aside>
  );
}