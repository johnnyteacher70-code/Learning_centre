"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finishLesson, saveAttendance, type AttendanceEntry } from "../actions";
import { buttonClass, cn } from "@/components/ui";
import { useConfirm } from "@/components/confirm";

type Status = AttendanceEntry["status"];
const OPTIONS: { value: Status; label: string; on: string }[] = [
  { value: "present", label: "Keldi", on: "bg-emerald-600 text-white border-emerald-600" },
  { value: "absent", label: "Kelmadi", on: "bg-red-600 text-white border-red-600" },
  { value: "late", label: "Kechikdi", on: "bg-amber-500 text-white border-amber-500" },
  { value: "excused", label: "Sababli", on: "bg-sky-600 text-white border-sky-600" },
];

export function AttendanceSheet({
  groupId,
  date,
  students,
  initial,
  readOnly,
  alreadySaved,
  live = false,
}: {
  groupId: string;
  date: string;
  students: { id: string; full_name: string }[];
  initial: Record<string, Status>;
  readOnly: boolean;
  alreadySaved: boolean;
  /** Dars davom etmoqda: «Darsni tugatish» tugmasi ko'rinadi */
  live?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [marks, setMarks] = useState<Record<string, Status>>(() =>
    Object.fromEntries(students.map((s) => [s.id, initial[s.id] ?? "present"])),
  );
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const counts = OPTIONS.map((o) => ({ ...o, n: Object.values(marks).filter((m) => m === o.value).length }));

  function set(id: string, status: Status) {
    if (readOnly) return;
    setMessage(null);
    setMarks((m) => ({ ...m, [id]: status }));
  }

  function save() {
    startTransition(async () => {
      const res = await saveAttendance(
        groupId,
        date,
        students.map((s) => ({ student_id: s.id, status: marks[s.id] })),
      );
      if ("error" in res && res.error) setMessage({ type: "error", text: res.error });
      else {
        setMessage({ type: "ok", text: "Davomat saqlandi" });
        router.refresh();
      }
    });
  }

  async function finish() {
    const absent = Object.values(marks).filter((m) => m === "absent").length;
    const ok = await confirm({
      title: "Darsni tugatasizmi?",
      text: `Davomat saqlanadi: ${students.length - absent} kishi keldi, ${absent} kishi kelmadi. Keyin ham 48 soat ichida tuzatish mumkin.`,
      confirmLabel: "Darsni tugatish",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await finishLesson(
        groupId,
        students.map((s) => ({ student_id: s.id, status: marks[s.id] })),
      );
      if ("error" in res && res.error) setMessage({ type: "error", text: res.error });
      else {
        setMessage({ type: "ok", text: "Dars tugadi, davomat saqlandi" });
        router.refresh();
      }
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-zinc-100 px-4 py-3 text-sm">
        {counts.map((c) => (
          <span key={c.value} className="text-zinc-600">
            {c.label}: <span className="font-semibold tabular-nums text-zinc-900">{c.n}</span>
          </span>
        ))}
      </div>

      <ul className="divide-y divide-zinc-100">
        {students.map((s, i) => (
          <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-zinc-900">
              <span className="mr-2 inline-block w-5 text-right text-sm tabular-nums text-zinc-400">{i + 1}.</span>
              {s.full_name}
            </span>
            <div className="grid grid-cols-4 gap-1.5 sm:flex">
              {OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={marks[s.id] === o.value}
                  onClick={() => set(s.id, o.value)}
                  className={cn(
                    "min-h-10 rounded-lg border px-1.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm",
                    marks[s.id] === o.value ? o.on : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50",
                    readOnly && "cursor-not-allowed opacity-70",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-0">
        <div className="text-sm">
          {message ? (
            <span className={message.type === "ok" ? "text-emerald-700" : "text-red-600"} role="status">
              {message.text}
            </span>
          ) : readOnly ? (
            <span className="text-zinc-500">Bu sana uchun davomatni faqat administrator o&apos;zgartira oladi.</span>
          ) : (
            <span className="text-zinc-500">
              {live
                ? "Kelmaganlarni belgilang. Dars oxirida «Darsni tugatish» ni bosing."
                : alreadySaved
                  ? "Davomat avval saqlangan. O'zgartirib, qayta saqlashingiz mumkin."
                  : "Hamma «Keldi» holatida. Faqat kelmaganlarni belgilang."}
            </span>
          )}
        </div>
        {!readOnly && !live && (
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="w-full rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:w-auto sm:py-2.5"
          >
            {pending ? "Saqlanmoqda…" : "Saqlash"}
          </button>
        )}
        {!readOnly && live && (
          <div className="grid grid-cols-[1fr_2fr] gap-2 sm:flex">
            <button type="button" onClick={save} disabled={pending} className={buttonClass("secondary", "py-3 sm:py-2.5")}>
              Saqlash
            </button>
            <button type="button" onClick={finish} disabled={pending} className={buttonClass("primary", "py-3 font-semibold sm:px-6 sm:py-2.5")}>
              {pending ? "Saqlanmoqda…" : "■ Darsni tugatish"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
