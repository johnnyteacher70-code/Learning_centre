import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui";
import { StudentForm } from "../student-form";
import { createStudent } from "../actions";

export const metadata: Metadata = { title: "Yangi o'quvchi" };

export default async function NewStudentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: groups } = await supabase.from("groups").select("id, name").eq("status", "active").order("name");
  return (
    <>
      <PageHeader title="Yangi o'quvchi" back={{ href: "/students", label: "O'quvchilar" }} />
      <Card className="max-w-3xl p-5">
        <StudentForm action={createStudent} groups={groups ?? []} submitLabel="O'quvchini qo'shish" />
      </Card>
    </>
  );
}
