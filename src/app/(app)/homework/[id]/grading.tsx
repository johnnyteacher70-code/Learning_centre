"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/components/ui";
import { HOMEWORK_STATUS } from "@/lib/homework";
import { saveResults, type ResultEntry } from "../actions";

type Status = "done" | "partial" | "missed";
type Row = { status: Status | null; score: string; is_late: boolean; comment: string };

export function GradingSheet({
  homeworkId,
  maxScore,
  students,
  initial,
  overdue,
}: {
  homeworkId: string;
  maxScore: number | null;
  students: { id: string; full_name: string }[];
  initial: Record<string, { status: Status; score: number | null; is_late: boolean; comment: string | null }>;
  overdue: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      students.map((s) => {
        const r = initial[s.id];
        return [s.id, { status: r?.status ?? null, score: r?.score?.toString() ?? "", is_late: r?.is_late ?? false, comment: r?.comment ?? "" }];
      }),
    ),
  );
  const [openComment, setOpenComment] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const counts = useMemo(() => {
    const v = Object.values(rows);
    return {
      done: v.filter((r) => r.status === "done").length,
      partial: v.filter((r) => r.status === "partial").length,
      missed: v.filter((r) => r.status === "missed").length,
      unchecked: v.filter((r) => !r.status).length,
    };
  }, [rows]);

  function update(id: string, patch: Partial<Row>) {
    setMessage(null);
    setDirty(true);
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  }

  function markRest(status: Status) {
    setMessage(null);
    setDirty(true);
    setRows((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.status ? v : { ...v, status }])));
  }

  function save() {
    const entries: ResultEntry[] = students.map((s) => {
      const r = rows[s.id];
      return {
        student_id: s.id,
        status: r.status,
        score: r.score.trim() === "" ? null : Number(r.score),
        is_late: r.is_late,
        comment: r.comment || null,
      };
    });
    const bad = entries.find((e) => e.score !== null && (!Number.isFinite(e.score) || e.score < 0 || (maxScore !== null && e.score > maxScore)));
    if (bad) {
      setMessage({ type: "error", text: `Ball 0 dan ${maxScore ?? "∞"} gacha bo'lishi kerak` });
      return;
    }
    start(async () => {
      const res = await saveResults(homeworkId, entries);
      if ("error" in res && res.error) setMessage({ type: "error", text: res.error });
      else {
        setDirty(false);
        setMessage({ type: "ok", text: "Natijalar saqlandi" });
        router.refresh();
      }
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
          <span>
            Bajardi: <b className="tabular-nums text-zinc-900">{counts.done}</b>
          </span>
          <span>
            Qisman: <b className="tabular-nums text-zinc-900">{counts.partial}</b>
          </span>
          <span>
            Bajarmadi: <b className="tabular-nums text-zinc-900">{counts.missed}</b>
          </span>
          {counts.unchecked > 0 && (
            <span className="text-amber-700">
              Tekshirilmagan: <b className="tabular-nums">{counts.unchecked}</b>
            </span>
          )}
        </div>
        {counts.unchecked > 0 && (
          <div className="flex gap-2 text-sm">
            <button type="button" onClick={() => markRest("done")} className="rounded-lg px-2 py-1 font-medium text-emerald-700 hover:bg-emerald-50">
              Qolganlar: bajardi
            </button>
            {overdue && (
              <button type="button" onClick={() => markRest("missed")} className="rounded-lg px-2 py-1 font-medium text-red-700 hover:bg-red-50">
                Qolganlar: bajarmadi
              </button>
            )}
          </div>
        )}
      </div>

      <ul className="divide-y divide-zinc-100">
        {students.map((s, i) => {
          const r = rows[s.id];
          return (
            <li key={s.id} className="px-4 py-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="font-medium text-zinc-900">
                  <span className="mr-2 inline-block w-5 text-right text-sm tabular-nums text-zinc-400">{i + 1}.</span>
                  {s.full_name}
                  {!r.status && <span className="ml-2 text-xs font-normal text-amber-700">tekshirilmagan</span>}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="grid flex-1 grid-cols-3 gap-1.5 sm:flex sm:flex-none">
                    {(["done", "partial", "missed"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={r.status === st}
                        onClick={() => update(s.id, { status: r.status === st ? null : st })}
                        className={cn(
                          "min-h-10 rounded-lg border px-2 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
                          r.status === st ? HOMEWORK_STATUS[st].on : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50",
                        )}
                      >
                        {HOMEWORK_STATUS[st].label}
                      </button>
                    ))}
                  </div>
                  {maxScore !== null && (
                    <label className="flex items-center gap-1 text-sm text-zinc-500">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={maxScore}
                        value={r.score}
                        onChange={(e) => update(s.id, { score: e.target.value })}
                        aria-label={`${s.full_name} bali`}
                        placeholder="—"
                        className="h-10 w-16 rounded-lg border border-zinc-300 px-2 text-center tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <span className="tabular-nums">/{maxScore}</span>
                    </label>
                  )}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-7 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-600">
                  <input type="checkbox" checked={r.is_late} onChange={(e) => update(s.id, { is_late: e.target.checked })} className="h-4 w-4 rounded border-zinc-300 text-indigo-600" />
                  Kech topshirdi
                </label>
                <button type="button" onClick={() => setOpenComment(openComment === s.id ? null : s.id)} className="text-indigo-700 hover:underline">
                  {r.comment ? "Izohni o'zgartirish" : "+ Izoh"}
                </button>
                {r.comment && openComment !== s.id && <span className="truncate text-zinc-500">«{r.comment}»</span>}
              </div>
              {openComment === s.id && (
                <input
                  autoFocus
                  value={r.comment}
                  onChange={(e) => update(s.id, { comment: e.target.value })}
                  placeholder="O'qituvchi izohi"
                  className="mt-2 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:ml-7 sm:w-[calc(100%-1.75rem)]"
                />
              )}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-0">
        <div className="text-sm">
          {message ? (
            <span role="status" className={message.type === "ok" ? "text-emerald-700" : "text-red-600"}>
              {message.text}
            </span>
          ) : dirty ? (
            <span className="text-amber-700">Saqlanmagan o&apos;zgarishlar bor</span>
          ) : (
            <span className="text-zinc-500">Holatni qayta bossangiz, belgi olib tashlanadi.</span>
          )}
        </div>
        <button
          type="button"
          onClick={save}
          disabled={pending || !dirty}
          className="w-full rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 sm:w-auto sm:py-2.5"
        >
          {pending ? "Saqlanmoqda…" : "Natijalarni saqlash"}
        </button>
      </div>
    </div>
  );
}
