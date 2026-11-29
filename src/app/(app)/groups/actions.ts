"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseMoney, str, todayTashkent } from "@/lib/format";
import type { FormState } from "@/components/form";

function readGroup(formData: FormData) {
  const weekdays = formData.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7);
  return {
    name: str(formData.get("name")),
    subject: str(formData.get("subject")),
    teacher_id: str(formData.get("teacher_id")),
    weekdays,
    start_time: str(formData.get("start_time")),
    monthly_price: parseMoney(formData.get("monthly_price")),
    start_date: str(formData.get("start_date")) ?? todayTashkent(),
  };
}

function validate(g: ReturnType<typeof readGroup>) {
  if (!g.name) return "Guruh nomini kiriting";
  if (g.weekdays.length === 0) return "Kamida bitta dars kunini tanlang";
  if (!Number.isFinite(g.monthly_price) || g.monthly_price < 0) return "Oylik narx noto'g'ri";
  return null;
}

export async function createGroup(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const g = readGroup(formData);
  const err = validate(g);
  if (err) return { error: err };
  const supabase = await createClient();
  const { data, error } = await supabase.from("groups").insert(g).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/groups");
  redirect(`/groups/${data.id}`);
}

export async function updateGroup(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const g = readGroup(formData);
  const err = validate(g);
  if (err) return { error: err };
  const supabase = await createClient();
  const { error } = await supabase.from("groups").update(g).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/groups/${id}`);
  redirect(`/groups/${id}`);
}

export async function setGroupStatus(id: string, status: "active" | "archived") {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("groups").update({ status }).eq("id", id);
  revalidatePath(`/groups/${id}`);
  revalidatePath("/groups");
}

export async function addStudentToGroup(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const studentId = str(formData.get("student_id"));
  if (!studentId) return { error: "O'quvchini tanlang" };
  const customPriceRaw = str(formData.get("custom_price"));
  const custom_price = customPriceRaw ? parseMoney(customPriceRaw) : null;
  const discount_percent = Number(formData.get("discount_percent") || 0);
  if (custom_price !== null && (!Number.isFinite(custom_price) || custom_price < 0)) return { error: "Shaxsiy narx noto'g'ri" };
  if (!(discount_percent >= 0 && discount_percent <= 100)) return { error: "Chegirma 0 dan 100 gacha bo'lishi kerak" };

  const supabase = await createClient();
  const { error } = await supabase.from("group_students").upsert(
    {
      group_id: groupId,
      student_id: studentId,
      joined_at: str(formData.get("joined_at")) ?? todayTashkent(),
      left_at: null,
      custom_price,
      discount_percent,
    },
    { onConflict: "group_id,student_id" },
  );
  if (error) return { error: error.message };
  // Joriy oy uchun hisobni darhol yaratish (mutanosib summa bilan)
  await supabase.rpc("generate_monthly_charges", { p_month: todayTashkent() });
  revalidatePath(`/groups/${groupId}`);
  return { ok: "O'quvchi guruhga qo'shildi" };
}

export async function updateMembership(groupId: string, membershipId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const customPriceRaw = str(formData.get("custom_price"));
  const custom_price = customPriceRaw ? parseMoney(customPriceRaw) : null;
  const discount_percent = Number(formData.get("discount_percent") || 0);
  if (custom_price !== null && (!Number.isFinite(custom_price) || custom_price < 0)) return { error: "Shaxsiy narx noto'g'ri" };
  if (!(discount_percent >= 0 && discount_percent <= 100)) return { error: "Chegirma 0 dan 100 gacha bo'lishi kerak" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_students")
    .update({ custom_price, discount_percent })
    .eq("id", membershipId);
  if (error) return { error: error.message };
  revalidatePath(`/groups/${groupId}`);
  return { ok: "Saqlandi. Yangi narx keyingi oydan qo'llanadi." };
}

export async function removeFromGroup(groupId: string, membershipId: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase
    .from("group_students")
    .update({ left_at: str(formData.get("left_at")) ?? todayTashkent() })
    .eq("id", membershipId);
  revalidatePath(`/groups/${groupId}`);
}

export async function transferStudent(groupId: string, membershipId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const target = str(formData.get("target_group_id"));
  if (!target) return { error: "Yangi guruhni tanlang" };
  if (target === groupId) return { error: "Boshqa guruhni tanlang" };
  const supabase = await createClient();
  const { data: m } = await supabase.from("group_students").select("student_id").eq("id", membershipId).single();
  if (!m) return { error: "Topilmadi" };
  const today = todayTashkent();
  const { error: e1 } = await supabase.from("group_students").update({ left_at: today }).eq("id", membershipId);
  if (e1) return { error: e1.message };
  const { error: e2 } = await supabase
    .from("group_students")
    .upsert({ group_id: target, student_id: m.student_id, joined_at: today, left_at: null }, { onConflict: "group_id,student_id" });
  if (e2) return { error: e2.message };
  await supabase.rpc("generate_monthly_charges", { p_month: today });
  revalidatePath(`/groups/${groupId}`);
  revalidatePath(`/groups/${target}`);
  return { ok: "O'quvchi yangi guruhga o'tkazildi" };
}
