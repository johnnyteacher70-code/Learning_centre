import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "teacher" | "student";

export type Profile = {
  id: string;
  username: string;
  full_name: string;
  phone: string | null;
  role: Role;
  is_active: boolean;
  student_id: string | null;
};

/** Joriy foydalanuvchi profili. Kirilmagan bo'lsa /login ga yuboradi. */
export const getProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, phone, role, is_active, student_id")
    .eq("id", userId)
    .single();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    redirect("/login?blocked=1");
  }
  return profile as Profile;
});

/** Faqat admin uchun sahifa yoki amal. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect(profile.role === "student" ? "/me" : "/");
  return profile;
}

/** Xodimlar (admin, o'qituvchi) uchun. O'quvchi kabinetiga yuboriladi. */
export async function requireStaff(): Promise<Profile> {
  const profile = await getProfile();
  if (profile.role === "student") redirect("/me");
  return profile;
}

/** O'quvchi / ota-ona kabineti uchun. */
export async function requireStudent(): Promise<Profile & { student_id: string }> {
  const profile = await getProfile();
  if (profile.role !== "student" || !profile.student_id) redirect("/");
  return profile as Profile & { student_id: string };
}

export function usernameToEmail(username: string) {
  return `${username.trim().toLowerCase()}@edu.local`;
}
