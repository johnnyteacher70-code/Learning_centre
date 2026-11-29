"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseMoney, str, todayTashkent } from "@/lib/format";
import type { FormState } from "@/components/form";

function revalidateDebts(studentId: string) {
  revalidatePath(`/students/${studentId}`);
  revalidatePath("/debts");
  revalidatePath("/");
}

/** Q-03: to'lov qaydi */
export async function addPayment(studentId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const amount = parseMoney(formData.get("amount"));
  if (!Number.isFinite(amount) || amount <= 0) return { error: "To'lov summasini to'g'ri kiriting" };
  const method = formData.get("method") === "card" ? "card" : "cash";
  const paid_at = str(formData.get("paid_at")) ?? todayTashkent();
  if (paid_at > todayTashkent()) return { error: "To'lov sanasi kelajakda bo'lishi mumkin emas" };

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    student_id: studentId,
    amount,
    method,
    paid_at,
    note: str(formData.get("note")),
  });
  if (error) return { error: error.message };
  revalidateDebts(studentId);
  return { ok: "To'lov qayd qilindi" };
}

/** Q-07: to'lovni bekor qilish (o'chirilmaydi) */
export async function cancelPayment(studentId: string, paymentId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const reason = str(formData.get("reason"));
  if (!reason) return { error: "Bekor qilish sababini yozing" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("payments")
    .update({ is_cancelled: true, cancel_reason: reason })
    .eq("id", paymentId)
    .eq("is_cancelled", false);
  if (error) return { error: error.message };
  revalidateDebts(studentId);
  return { ok: "To'lov bekor qilindi" };
}

/** Q-02: oylik hisob summasini qo'lda o'zgartirish */
export async function updateCharge(studentId: string, chargeId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const amount = parseMoney(formData.get("amount"));
  if (!Number.isFinite(amount) || amount < 0) return { error: "Summani to'g'ri kiriting" };
  const supabase = await createClient();
  const { error } = await supabase.from("monthly_charges").update({ amount, is_manual: true }).eq("id", chargeId);
  if (error) return { error: error.message };
  revalidateDebts(studentId);
  return { ok: "Hisob yangilandi" };
}

/** Joriy oy uchun yetishmayotgan hisoblarni yaratish (avtomatik vazifa bilan bir xil) */
export async function generateCharges(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const month = str(formData.get("month")) ?? todayTashkent();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_monthly_charges", { p_month: month });
  if (error) return { error: error.message };
  revalidatePath("/debts");
  revalidatePath("/");
  return { ok: data ? `${data} ta yangi hisob yaratildi` : "Barcha hisoblar allaqachon yaratilgan" };
}
