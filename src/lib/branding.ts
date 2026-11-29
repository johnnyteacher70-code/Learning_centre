import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Markaz nomi va logotipi (kirish sahifasida ham ishlaydi) */
export const getBranding = cache(async (): Promise<{ centerName: string; logoUrl: string | null }> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_branding").maybeSingle<{ center_name: string; logo_url: string | null }>();
  return { centerName: data?.center_name ?? "O'quv markaz", logoUrl: data?.logo_url ?? null };
});
