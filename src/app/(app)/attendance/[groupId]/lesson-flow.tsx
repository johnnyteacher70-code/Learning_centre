"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass, Card } from "@/components/ui";
import { useConfirm } from "@/components/confirm";
import { formatClock, formatDuration } from "@/lib/format";
import { reopenLesson, startLesson } from "../actions";

/** 1-qadam: dars hali boshlanmagan */
export function StartLessonCard({
  groupId,
  studentCount,
  plannedTime,
}: {
  groupId: string;
  studentCount: number;
  plannedTime: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Card className="p-6 text-center">
      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-2xl text-indigo-600" aria-hidden>
        ▶
      </div>
      <p className="text-lg font-semibold">Dars hali boshlanmagan</p>
      <p className="mt-1 text-sm text-zinc-500">
        {studentCount} o&apos;quvchi
        {plannedTime && ` · reja bo'yicha ${plannedTime}`}
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await startLesson(groupId);
            if ("error" in res && res.error) setError(res.error);
            else router.refresh();
          })
        }
        className={buttonClass("primary", "mt-5 w-full py-3 text-base sm:w-auto sm:px-10")}
      >
        {pending ? "Boshlanmoqda…" : "▶ Darsni boshlash"}
      </button>
      <p className="mt-3 text-xs text-zinc-500">Darsni boshlaganingizdan keyin shu yerda davomat qilasiz va darsni tugatasiz.</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </Card>
  );
}

/** 2-qadam: dars davom etmoqda (taymer bilan) */
export function LiveBanner({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
      <span className="relative flex h-3 w-3 shrink-0" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
      </span>
      <span>
        <b>Dars davom etmoqda</b> · {formatClock(startedAt)} da boshlandi · {formatDuration(startedAt, now)}
      </span>
    </div>
  );
}

/** 3-qadam: dars tugagan — qayta ochish */
export function ReopenButton({ groupId }: { groupId: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span>
      <button
        type="button"
        disabled={pending}
        className="text-sm font-medium text-emerald-800 underline decoration-dotted underline-offset-4 hover:text-emerald-950"
        onClick={async () => {
          if (!(await confirm({ title: "Darsni qayta ochasizmi?", text: "Dars yana «davom etmoqda» holatiga o'tadi. Keyin uni qayta tugatishingiz kerak.", confirmLabel: "Qayta ochish" })))
            return;
          start(async () => {
            setError(null);
            const res = await reopenLesson(groupId);
            if ("error" in res && res.error) setError(res.error);
            else router.refresh();
          });
        }}
      >
        {pending ? "…" : "Darsni qayta ochish"}
      </button>
      {error && <span className="ml-2 text-red-600">{error}</span>}
    </span>
  );
}
