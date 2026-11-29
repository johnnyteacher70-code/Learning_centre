"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { inputClass, cn } from "./ui";

/** Kun bo'yicha o'tish: ← [sana] →. Sana tanlansa darhol ochiladi. */
export function DateNav({ basePath, date, today, prev, next }: { basePath: string; date: string; today: string; prev: string; next: string | null }) {
  const router = useRouter();
  const arrow = "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50";
  const sep = basePath.includes("?") ? "&" : "?";
  return (
    <div className="flex items-center gap-2">
      <Link href={`${basePath}${sep}date=${prev}`} className={arrow} aria-label="Oldingi kun">
        ←
      </Link>
      <input
        type="date"
        aria-label="Sana"
        value={date}
        max={today}
        onChange={(e) => e.target.value && router.push(`${basePath}${sep}date=${e.target.value}`)}
        className={cn(inputClass, "h-10 min-w-0 flex-1 text-center sm:w-44 sm:flex-none")}
      />
      {next ? (
        <Link href={`${basePath}${sep}date=${next}`} className={arrow} aria-label="Keyingi kun">
          →
        </Link>
      ) : (
        <span className={cn(arrow, "pointer-events-none opacity-40")} aria-hidden>
          →
        </span>
      )}
      {date !== today && (
        <Link href={basePath} className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50">
          Bugun
        </Link>
      )}
    </div>
  );
}
