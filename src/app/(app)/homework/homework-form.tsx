"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Field, Input, Select, Textarea, buttonClass } from "@/components/ui";
import { FormMessage } from "@/components/form";
import { addDays } from "@/lib/format";
import { createHomework } from "./actions";

const MAX_BYTES = 10 * 1024 * 1024;

function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(0, 60) || "fayl";
  const ext = dot > 0 ? name.slice(dot).replace(/[^\w.]/g, "").slice(0, 10) : "";
  return base + ext;
}

export function HomeworkForm({
  groups,
  defaultGroupId,
  today,
}: {
  groups: { id: string; name: string }[];
  defaultGroupId?: string;
  today: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileInfo, setFileInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [step, setStep] = useState<string>("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const groupId = String(fd.get("group_id") ?? "");
    const file = fileRef.current?.files?.[0] ?? null;
    if (file && file.size > MAX_BYTES) {
      setError("Fayl 10 MB dan katta bo'lmasligi kerak");
      return;
    }

    start(async () => {
      let file_path: string | null = null;
      if (file) {
        setStep("Fayl yuklanmoqda…");
        const supabase = createClient();
        const path = `${groupId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const { error: upErr } = await supabase.storage.from("homework").upload(path, file, { contentType: file.type || undefined });
        if (upErr) {
          setError("Faylni yuklab bo'lmadi: " + upErr.message);
          setStep("");
          return;
        }
        file_path = path;
      }
      setStep("Saqlanmoqda…");
      const maxRaw = String(fd.get("max_score") ?? "").trim();
      const res = await createHomework({
        group_id: groupId,
        title: String(fd.get("title") ?? ""),
        description: String(fd.get("description") ?? "").trim() || null,
        given_at: String(fd.get("given_at") ?? today),
        due_date: String(fd.get("due_date") ?? ""),
        max_score: maxRaw ? Number(maxRaw) : null,
        file_path,
        file_name: file ? file.name : null,
      });
      if (res.error) {
        if (file_path) await createClient().storage.from("homework").remove([file_path]);
        setError(res.error);
        setStep("");
        return;
      }
      router.push(`/homework/${res.id}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <FormMessage state={error ? { error } : undefined} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Guruh *">
          <Select name="group_id" required defaultValue={defaultGroupId ?? (groups.length === 1 ? groups[0].id : "")}>
            <option value="" disabled>
              Tanlang…
            </option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sarlavha *">
          <Input name="title" required maxLength={200} placeholder="Masalan: Unit 5, 1-3 mashqlar" />
        </Field>
      </div>
      <Field label="Tavsif">
        <Textarea name="description" rows={4} placeholder="Nima qilish kerakligi, sahifalar, talablar…" />
      </Field>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Berilgan sana">
          <Input type="date" name="given_at" defaultValue={today} />
        </Field>
        <Field label="Topshirish muddati *">
          <Input type="date" name="due_date" required defaultValue={addDays(today, 2)} min={today} />
        </Field>
        <Field label="Maksimal ball" hint="Ixtiyoriy" className="col-span-2 sm:col-span-1">
          <Input type="number" name="max_score" min={1} max={1000} placeholder="Masalan: 10" />
        </Field>
      </div>
      <Field label="Fayl yoki rasm (ixtiyoriy, 10 MB gacha)">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setFileInfo(f ? `${f.name} · ${(f.size / 1024 / 1024).toFixed(1)} MB` : null);
          }}
          className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
        />
        {fileInfo && <span className="mt-1 block text-xs text-zinc-500">{fileInfo}</span>}
      </Field>
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={buttonClass("primary", "w-full sm:w-auto")}>
          {pending ? step || "Saqlanmoqda…" : "Vazifani berish"}
        </button>
      </div>
    </form>
  );
}
