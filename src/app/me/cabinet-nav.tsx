"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

const ITEMS = [
  { href: "/me", label: "Asosiy", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-8.5Z" },
  { href: "/me/homework", label: "Vazifalar", icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" },
  { href: "/me/attendance", label: "Davomat", icon: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
  { href: "/me/payments", label: "To'lovlar", icon: "M12 8c-1.66 0-3 .9-3 2s1.34 2 3 2 3 .9 3 2-1.34 2-3 2m0-8c1.11 0 2.08.4 2.6 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.4-2.6-1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const active = (path: string, href: string) => (href === "/me" ? path === "/me" : path.startsWith(href));

export function CabinetTopNav() {
  const path = usePathname();
  return (
    <nav className="hidden gap-1 sm:flex">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "rounded-lg px-3 py-2 text-sm font-medium",
            active(path, i.href) ? "bg-indigo-50 text-indigo-700" : "text-zinc-600 hover:bg-zinc-100",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function CabinetBottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
      <div className="flex">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active(path, i.href) ? "text-indigo-700" : "text-zinc-500")}
          >
            <Icon d={i.icon} />
            {i.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
