import { createBrowserClient } from "@supabase/ssr";

/** Brauzerdagi Supabase mijozi (fayl yuklash uchun). Sessiya cookie orqali olinadi. */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}
