"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function UserMenu({
  name,
  role,
  logout,
  settingsHref = "/settings",
  settingsLabel = "Sozlamalar",
}: {
  name: string;
  role: string;
  logout: () => Promise<void>;
  settingsHref?: string;
  settingsLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Profil menyusi"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700"
      >
        {initials}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-40 w-56 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
          <div className="border-b border-zinc-100 px-4 py-3">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="text-xs text-zinc-500">{role}</p>
          </div>
          <Link href={settingsHref} onClick={() => setOpen(false)} className="block px-4 py-3 text-sm hover:bg-zinc-50">
            {settingsLabel}
          </Link>
          <form action={logout}>
            <button className="block w-full px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50">Chiqish</button>
          </form>
        </div>
      )}
    </div>
  );
}
