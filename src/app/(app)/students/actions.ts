"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { str, todayTashkent } from "@/lib/format";
import type { FormState } from "@/components/form";

function readStudent(formData: FormData) {
  return {
    full_name: str(formData.get("full_name")),
    phone: str(formData.get("phone")),
    parent_name: str(formData.get("parent_name")),
    parent_phone: str(formData.get("parent_phone")),
    birth_date: str(formData.get("birth_date")),
    note: str(formData.get("note")),
  };
}

function validate(s: ReturnType<typeof readStudent>) {
  if (!s.full_name) return "Ism-familiyani kiriting";
  if (!s.parent_phone) return "Ota-ona telefonini kiriting";
  return null;
}

export async function createStudent(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const s = readStudent(formData);
  const err = validate(s);
  if (err) return { error: err };
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").insert(s).select("id").single();
  if (error) return { error: error.message };

  const groupId = str(formData.get("group_id"));
  if (groupId) {
    await supabase.from("group_students").insert({ group_id: groupId, student_id: data.id, joined_at: todayTashkent() });
    await supabase.rpc("generate_monthly_charges", { p_month: todayTashkent() });
  }
  revalidatePath("/students");
  redirect(`/students/${data.id}`);
}

export async function updateStudent(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const s = readStudent(formData);
  const err = validate(s);
  if (err) return { error: err };
  const supabase = await createClient();
  const { error } = await supabase.from("students").update(s).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/students/${id}`);
  redirect(`/students/${id}`);
}

export async function setStudentStatus(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(formData.get("status"));
  if (!["active", "paused", "left"].includes(status)) return { error: "Noto'g'ri holat" };
  const left_at = status === "left" ? (str(formData.get("left_at")) ?? todayTashkent()) : null;
  const left_reason = status === "left" ? str(formData.get("left_reason")) : null;
  if (status === "left" && !left_reason) return { error: "Ketish sababini kiriting" };

  const supabase = await createClient();
  const { error } = await supabase.from("students").update({ status, left_at, left_reason }).eq("id", id);
  if (error) return { error: error.message };
  if (status === "left") {
    // Barcha faol guruhlardan chiqarish
    await supabase.from("group_students").update({ left_at }).eq("student_id", id).is("left_at", null);
  }
  revalidatePath(`/students/${id}`);
  return { ok: "Holat yangilandi" };
}

/** 3-bosqich: o'quvchi / ota-ona kabinetini ochish */
export async function createStudentAccount(studentId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_student_account", {
    p_student_id: studentId,
    p_username: String(formData.get("username") ?? ""),
    p_password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: error.message };
  revalidatePath(`/students/${studentId}`);
  return { ok: "Kabinet ochildi. Login va parolni ota-onaga bering." };
}

export async function resetStudentPassword(studentId: string, userId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_staff_password", { p_user_id: userId, p_password: String(formData.get("password") ?? "") });
  if (error) return { error: error.message };
  revalidatePath(`/students/${studentId}`);
  return { ok: "Yangi parol o'rnatildi" };
}

export async function setStudentAccountActive(studentId: string, userId: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.rpc("set_staff_active", { p_user_id: userId, p_active: active });
  revalidatePath(`/students/${studentId}`);
}
