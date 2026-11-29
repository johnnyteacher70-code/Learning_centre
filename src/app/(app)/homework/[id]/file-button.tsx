"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { getHomeworkFileUrl } from "../actions";

export function FileButton({ homeworkId, fileName }: { homeworkId: string; fileName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await getHomeworkFileUrl(homeworkId);
            if (res.url) window.location.href = res.url;
            else setError(res.error ?? "Xato");
          })
        }
        className={buttonClass("secondary", "max-w-full")}
      >
        <span aria-hidden>📎</span>
        <span className="truncate">{pending ? "Ochilmoqda…" : fileName}</span>
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
