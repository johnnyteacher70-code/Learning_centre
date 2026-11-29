"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "./ui";

type Key = "home" | "attendance" | "homework" | "groups" | "students" | "debts" | "reports" | "settings";
type Item = { key: Key; href: string; label: string; icon: string; adminOnly?: boolean };

const ITEMS: Item[] = [
  { key: "home", href: "/", label: "Bosh sahifa", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-8.5Z" },
  { key: "attendance", href: "/attendance", label: "Davomat", icon: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
  { key: "homework", href: "/homework", label: "Vazifalar", icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" },
  { key: "groups", href: "/groups", label: "Guruhlar", icon: "M17 20h5v-1a4 4 0 0 0-5-3.87M9 20H2v-1a4 4 0 0 1 7-2.65M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" },
  { key: "students", href: "/students", label: "O'quvchilar", icon: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z", adminOnly: true },
  { key: "debts", href: "/debts", label: "Qarzdorlik", icon: "M12 8c-1.66 0-3 .9-3 2s1.34 2 3 2 3 .9 3 2-1.34 2-3 2m0-8c1.11 0 2.08.4 2.6 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.4-2.6-1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z", adminOnly: true },
  { key: "reports", href: "/reports", label: "Hisobotlar", icon: "M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2Zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z" },
  { key: "settings", href: "/settings", label: "Sozlamalar", icon: "M10.3 4.3c.4-1.7 2.9-1.7 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8.4 1.8 2.9 0 3.4a1.7 1.7 0 0 0-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 0 0-2.6 1c-.4 1.8-2.9 1.8-3.4 0a1.7 1.7 0 0 0-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 0 0-1.1-2.6c-1.7-.4-1.7-2.9 0-3.4a1.7 1.7 0 0 0 1.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 0 0 2.5-1.1ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" },
];

// Telefonda pastki panelda ko'rinadiganlar (qolganlari «Ko'proq» ichida)
const BOTTOM: Record<"admin" | "teacher", Key[]> = {
  admin: ["home", "attendance", "groups", "debts"],
  teacher: ["home", "attendance", "homework", "groups"],
};

const MORE_ICON = "M4 6h16M4 12h16M4 18h16";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function visible(isAdmin: boolean) {
  return ITEMS.filter((i) => isAdmin || !i.adminOnly);
}

export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {visible(isAdmin).map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
            isActive(pathname, i.href) ? "bg-indigo-50 text-indigo-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
          )}
        >
          <Icon d={i.icon} />
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const all = visible(isAdmin);
  const main = BOTTOM[isAdmin ? "admin" : "teacher"].map((k) => all.find((i) => i.key === k)!).filter(Boolean);
  const more = all.filter((i) => !main.includes(i));
  const moreActive = more.some((i) => isActive(pathname, i.href));

  const cellCls = (active: boolean) =>
    cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-indigo-700" : "text-zinc-500");

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-zinc-900/30 lg:hidden" onClick={() => setOpen(false)} aria-hidden />
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {open && (
          <ul className="grid grid-cols-2 gap-1 border-b border-zinc-100 p-2">
            {more.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium",
                    isActive(pathname, i.href) ? "bg-indigo-50 text-indigo-700" : "text-zinc-700 hover:bg-zinc-50",
                  )}
                >
                  <Icon d={i.icon} />
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mx-auto flex max-w-lg">
          {main.map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className={cellCls(isActive(pathname, i.href) && !open)}>
              <Icon d={i.icon} />
              {i.label}
            </Link>
          ))}
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cellCls(open || moreActive)}>
            <Icon d={open ? "M6 18 18 6M6 6l12 12" : MORE_ICON} />
            Ko&apos;proq
          </button>
        </div>
      </nav>
    </>
  );
}
