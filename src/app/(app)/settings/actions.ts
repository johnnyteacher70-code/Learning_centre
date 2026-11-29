"use server";

import { revalidatePath } from "next/cache";
import { getProfile, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/format";
import type { FormState } from "@/components/form";

function rpcError(message: string) {
  // Bazadagi o'zbekcha xato xabarlari to'g'ridan-to'g'ri ko'rsatiladi
  return { error: message };
}

export async function updateSettings(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const center_name = str(formData.get("center_name"));
  const absence_threshold = Number(formData.get("absence_threshold"));
  const debt_months_threshold = Number(formData.get("debt_months_threshold"));
  if (!center_name) return { error: "Markaz nomini kiriting" };
  if (!(absence_threshold >= 1 && absence_threshold <= 20)) return { error: "Dars soni 1 dan 20 gacha bo'lishi kerak" };
  if (!(debt_months_threshold >= 1 && debt_months_threshold <= 12)) return { error: "Oylar soni 1 dan 12 gacha bo'lishi kerak" };
  const supabase = await createClient();
  const { error } = await supabase.from("settings").update({ center_name, absence_threshold, debt_months_threshold }).eq("id", 1);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Sozlamalar saqlandi" };
}

export async function createStaff(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_staff_user", {
    p_username: String(formData.get("username") ?? ""),
    p_password: String(formData.get("password") ?? ""),
    p_full_name: str(formData.get("full_name")) ?? "",
    p_phone: str(formData.get("phone")),
    p_role: formData.get("role") === "admin" ? "admin" : "teacher",
  });
  if (error) return rpcError(error.message);
  revalidatePath("/settings");
  return { ok: "Xodim qo'shildi. Login va parolni unga bering." };
}

export async function resetPassword(userId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_staff_password", { p_user_id: userId, p_password: String(formData.get("password") ?? "") });
  if (error) return rpcError(error.message);
  return { ok: "Yangi parol o'rnatildi" };
}

export async function setStaffActive(userId: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.rpc("set_staff_active", { p_user_id: userId, p_active: active });
  revalidatePath("/settings");
}

export async function updateStaff(userId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const full_name = str(formData.get("full_name"));
  if (!full_name) return { error: "Ismni kiriting" };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name, phone: str(formData.get("phone")) }).eq("id", userId);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: "Saqlandi" };
}

/** A-03: o'z parolini o'zgartirish (admin ham, o'qituvchi ham) */
export async function changeOwnPassword(_: FormState, formData: FormData): Promise<FormState> {
  await getProfile();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 6) return { error: "Parol kamida 6 ta belgi bo'lishi kerak" };
  if (password !== confirm) return { error: "Parollar mos emas" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { ok: "Parolingiz o'zgartirildi" };
}

/** S-03: bayram va dam olish kunlari */
export async function addHoliday(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const date = String(formData.get("date") ?? "");
  const name = str(formData.get("name"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Sanani tanlang" };
  if (!name) return { error: "Bayram nomini kiriting" };
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").upsert({ date, name });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/attendance");
  revalidatePath("/");
  return { ok: "Qo'shildi" };
}

export async function deleteHoliday(date: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("holidays").delete().eq("date", date);
  revalidatePath("/settings");
  revalidatePath("/attendance");
  revalidatePath("/");
}

/** O'zbekistonning sanasi o'zgarmas rasmiy bayramlarini berilgan yil uchun qo'shish */
export async function addStandardHolidays(year: number) {
  await requireAdmin();
  const list: [string, string][] = [
    ["01-01", "Yangi yil"],
    ["01-14", "Vatan himoyachilari kuni"],
    ["03-08", "Xalqaro xotin-qizlar kuni"],
    ["03-21", "Navro'z bayrami"],
    ["05-09", "Xotira va qadrlash kuni"],
    ["09-01", "Mustaqillik kuni"],
    ["10-01", "O'qituvchi va murabbiylar kuni"],
    ["12-08", "Konstitutsiya kuni"],
  ];
  const supabase = await createClient();
  await supabase
    .from("holidays")
    .upsert(list.map(([md, name]) => ({ date: `${year}-${md}`, name })), { onConflict: "date", ignoreDuplicates: true });
  revalidatePath("/settings");
  revalidatePath("/attendance");
}

/** K-13: logotip (yuklangan rasmning ochiq havolasi yoki null) */
export async function setLogo(url: string | null): Promise<{ error?: string }> {
  await requireAdmin();
  if (url !== null && !url.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/branding/`)) {
    return { error: "Noto'g'ri havola" };
  }
  const supabase = await createClient();
  const { data: prev } = await supabase.from("settings").select("logo_url").single();
  const { error } = await supabase.from("settings").update({ logo_url: url }).eq("id", 1);
  if (error) return { error: error.message };
  const oldPath = prev?.logo_url?.split("/branding/")[1];
  if (oldPath && prev?.logo_url !== url) await supabase.storage.from("branding").remove([oldPath]);
  revalidatePath("/", "layout");
  return {};
}
