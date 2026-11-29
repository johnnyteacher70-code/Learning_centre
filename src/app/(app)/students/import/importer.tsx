"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Badge, buttonClass, cn } from "@/components/ui";
import { FormMessage } from "@/components/form";
import { commitImport, previewImport, type ImportRow } from "./actions";

export function Importer() {
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const valid = rows?.filter((r) => r.errors.length === 0) ?? [];
  const invalid = rows?.filter((r) => r.errors.length > 0) ?? [];

  if (done !== null) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-3xl">✓</p>
        <p className="mt-2 text-lg font-semibold">{done} ta o&apos;quvchi qo&apos;shildi</p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/students" className={buttonClass("primary")}>
            O&apos;quvchilar ro&apos;yxati
          </Link>
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => {
              setDone(null);
              setRows(null);
              setFileName(null);
            }}
          >
            Yana yuklash
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setError(null);
          setRows(null);
          start(async () => {
            const res = await previewImport(fd);
            if (res.error) setError(res.error);
            else setRows(res.rows ?? []);
          });
        }}
      >
        <FormMessage state={error ? { error } : undefined} />
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-4 py-8 text-center hover:border-indigo-400 hover:bg-indigo-50/40">
          <span className="text-2xl" aria-hidden>
            📄
          </span>
          <span className="text-sm font-medium text-zinc-800">{fileName ?? "Excel faylni tanlang (.xlsx)"}</span>
          <span className="text-xs text-zinc-500">4 MB gacha, 1000 tagacha o&apos;quvchi</span>
          <input
            type="file"
            name="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            className="sr-only"
            onChange={(e) => {
              setFileName(e.target.files?.[0]?.name ?? null);
              setRows(null);
              setError(null);
            }}
          />
        </label>
        <button type="submit" disabled={pending || !fileName} className={buttonClass("secondary", "w-full")}>
          {pending && !rows ? "Tekshirilmoqda…" : "Faylni tekshirish"}
        </button>
      </form>

      {rows && (
        <div className="border-t border-zinc-100">
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
            <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">{valid.length} ta tayyor</Badge>
            {invalid.length > 0 && <Badge className="bg-red-50 text-red-700 ring-red-200">{invalid.length} ta xato</Badge>}
            {invalid.length > 0 && <span className="text-zinc-500">Xato qatorlar yuklanmaydi. Ularni faylda tuzatib, qayta yuklashingiz mumkin.</span>}
          </div>
          <ul className="max-h-[50vh] overflow-y-auto border-y border-zinc-100">
            {rows.map((r) => (
              <li key={r.row} className={cn("border-b border-zinc-100 px-4 py-2.5 text-sm last:border-b-0", r.errors.length > 0 && "bg-red-50/50")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="mr-2 text-xs tabular-nums text-zinc-400">{r.row}-qator</span>
                    <span className="font-medium">{r.full_name || "—"}</span>
                    <div className="text-xs text-zinc-500">
                      {r.parent_phone || "telefon yo'q"}
                      {r.group_id ? ` · ${r.group_name}` : ""}
                      {r.birth_date ? ` · ${r.birth_date.split("-").reverse().join(".")}` : ""}
                    </div>
                    {r.errors.map((e) => (
                      <div key={e} className="text-xs text-red-700">
                        ✕ {e}
                      </div>
                    ))}
                    {r.warnings.map((w) => (
                      <div key={w} className="text-xs text-amber-700">
                        ! {w}
                      </div>
                    ))}
                  </div>
                  <span className={cn("shrink-0 text-xs font-medium", r.errors.length ? "text-red-700" : "text-emerald-700")}>{r.errors.length ? "Xato" : "OK"}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="p-4">
            <button
              type="button"
              disabled={pending || valid.length === 0}
              onClick={() =>
                start(async () => {
                  const res = await commitImport(valid);
                  if (res.error) setError(res.error);
                  if (res.inserted) setDone(res.inserted);
                })
              }
              className={buttonClass("primary", "w-full py-2.5")}
            >
              {pending ? "Yuklanmoqda…" : `${valid.length} ta o'quvchini qo'shish`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
