import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isAssigned } from "@/lib/homework";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { Card, EmptyState, Field, Input, PageHeader, Textarea } from "@/components/ui";
import { formatDate, todayTashkent } from "@/lib/format";
import { deleteHomework, updateHomework } from "../actions";
import { GradingSheet } from "./grading";
import { FileButton } from "./file-button";

export async function generateMetadata({ params }: PageProps<"/homework/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("homeworks").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Vazifa" };
}

export default async function HomeworkPage({ params }: PageProps<"/homework/[id]">) {
  await getProfile();
  const { id } = await params;
  const supabase = await createClient();
  const { data: hw } = await supabase.from("homeworks").select("*, group:groups(id, name), author:profiles(full_name)").eq("id", id).single();
  if (!hw) notFound();
  const group = hw.group as { id: string; name: string };
  const today = todayTashkent();

  const [{ data: members }, { data: results }] = await Promise.all([
    supabase.from("group_students").select("group_id, student_id, joined_at, left_at, student:students(id, full_name, status)").eq("group_id", hw.group_id),
    supabase.from("homework_results").select("student_id, status, score, is_late, comment").eq("homework_id", id),
  ]);

  const initial = Object.fromEntries((results ?? []).map((r) => [r.student_id, r]));
  type S = { id: string; full_name: string; status: string };
  const students = (members ?? [])
    .filter((m) => isAssigned(m, hw) && ((m.student as unknown as S).status === "active" || initial[m.student_id]))
    .map((m) => m.student as unknown as S)
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const overdue = hw.due_date < today;

  return (
    <>
      <PageHeader
        back={{ href: "/homework", label: "Vazifalar" }}
        title={hw.title}
        subtitle={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <span>{group.name}</span>
            <span>
              {formatDate(hw.given_at, false)} → <b className={overdue ? "text-zinc-700" : "text-amber-700"}>{formatDate(hw.due_date, false)}</b>
            </span>
            {hw.max_score && <span>Maks. {hw.max_score} ball</span>}
          </span>
        }
        actions={
          <>
            <Modal trigger="Tahrirlash" title="Vazifani tahrirlash">
              <ActionForm action={updateHomework.bind(null, id)} className="space-y-4">
                <Field label="Sarlavha">
                  <Input name="title" defaultValue={hw.title} required />
                </Field>
                <Field label="Tavsif">
                  <Textarea name="description" rows={4} defaultValue={hw.description ?? ""} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Muddat">
                    <Input type="date" name="due_date" defaultValue={hw.due_date} min={hw.given_at} required />
                  </Field>
                  <Field label="Maksimal ball">
                    <Input type="number" name="max_score" min={1} max={1000} defaultValue={hw.max_score ?? ""} />
                  </Field>
                </div>
                <SubmitButton className="w-full">Saqlash</SubmitButton>
              </ActionForm>
            </Modal>
            <form action={deleteHomework.bind(null, id)}>
              <ConfirmButton message="Vazifa va uning barcha natijalari o'chirilsinmi? Buni qaytarib bo'lmaydi.">O&apos;chirish</ConfirmButton>
            </form>
          </>
        }
      />

      {(hw.description || hw.file_name) && (
        <Card className="mb-4 space-y-3 p-4">
          {hw.description && <p className="whitespace-pre-wrap text-sm text-zinc-700">{hw.description}</p>}
          {hw.file_name && <FileButton homeworkId={id} fileName={hw.file_name} />}
        </Card>
      )}

      <Card>
        {students.length === 0 ? (
          <EmptyState title="Bu vazifa hech kimga tegishli emas" text="Guruhda faol o'quvchi yo'q." />
        ) : (
          <GradingSheet homeworkId={id} maxScore={hw.max_score} students={students.map(({ id, full_name }) => ({ id, full_name }))} initial={initial} overdue={overdue || hw.due_date === today} />
        )}
      </Card>
    </>
  );
}
