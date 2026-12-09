import { LogOut } from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWallet } from "@/lib/WalletContext";
import PixelIcon from "./PixelIcon";

function initials(account) {
  if (!account) return "W";
  return account.slice(0, 2).toUpperCase();
}

export default function SignInPill() {
  const { account, shortAccount, isConnected, isLoading, error, disconnect } = useWallet();

  if (isLoading) {
    return (
      <span className="fixed right-3 top-3 z-30 h-10 w-24 animate-pulse rounded-full bg-white/[0.06] ring-1 ring-inset ring-white/10" />
    );
  }

  if (!isConnected) {
    return (
      <div className="fixed right-3 top-3 z-30 flex flex-col items-end gap-1">
        <Link
          to="/connect"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_10px_26px_-12px_rgba(124,92,255,0.9)] ring-1 ring-inset ring-white/20 transition-transform duration-200 hover:-translate-y-0.5"
        >
          <PixelIcon name="user" size={14} />
          Connect wallet
        </Link>
        {error ? (
          <span className="max-w-64 rounded-lg bg-red-500/10 px-2 py-1 text-right text-[10px] text-red-200 ring-1 ring-inset ring-red-400/20">
            {error}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="fixed right-3 top-3 z-30">
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.06] pl-1.5 pr-3 text-sm font-medium ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/10">
          <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-primary to-indigo-700 text-[10px] font-bold text-white">
            {initials(account)}
          </span>
          <span className="max-w-[120px] truncate font-mono text-xs">{shortAccount}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-mono text-[10px] leading-relaxed break-all">
            {account}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => disconnect()} className="gap-2 text-sm">
            <LogOut className="size-4" />
            Disconnect wallet
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}