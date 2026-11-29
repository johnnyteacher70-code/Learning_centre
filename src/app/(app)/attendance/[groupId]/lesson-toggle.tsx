"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { useConfirm } from "@/components/confirm";
import { setLessonCancelled } from "../actions";

/** «Dars bo'lmadi» / «Darsni tiklash» tugmasi */
export function LessonToggle({ groupId, date, cancelled }: { groupId: string; date: string; cancelled: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className={cancelled ? buttonClass("secondary") : "text-sm text-zinc-500 underline decoration-dotted underline-offset-4 hover:text-red-600"}
        onClick={async () => {
          if (
            !cancelled &&
            !(await confirm({
              title: "Bu kuni dars bo'lmadimi?",
              text: "Dars bekor qilingan deb belgilanadi. Shu kun uchun kiritilgan davomat o'chiriladi.",
              confirmLabel: "Ha, dars bo'lmadi",
              danger: true,
            }))
          )
            return;
          start(async () => {
            setError(null);
            const res = await setLessonCancelled(groupId, date, !cancelled);
            if ("error" in res && res.error) setError(res.error);
            else router.refresh();
          });
        }}
      >
        {pending ? "…" : cancelled ? "Darsni tiklash" : "Bu kuni dars bo'lmadi"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
