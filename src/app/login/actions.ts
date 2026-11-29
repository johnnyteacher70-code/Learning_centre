"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { usernameToEmail } from "@/lib/auth";
import type { FormState } from "@/components/form";

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const identifier = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!identifier || !password) return { error: "Login (yoki telefon) va parolni kiriting" };

  const supabase = await createClient();
  // K-14: login yoki telefon raqami
  const { data: username } = await supabase.rpc("login_username", { p_identifier: identifier });
  if (!username) {
    return { error: "Bu telefon raqami bilan akkaunt topilmadi (yoki u bir nechta akkauntga tegishli). Loginni kiriting." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username as string),
    password,
  });
  if (error) {
    if (/banned/i.test(error.message)) return { error: "Akkaunt bloklangan. Administratorga murojaat qiling." };
    return { error: "Login yoki parol noto'g'ri" };
  }
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
