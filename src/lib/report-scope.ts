import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./auth";
import { monthEnd, monthStart, todayTashkent } from "./format";

export type ReportType = "attendance" | "homework" | "debts";

/** URL parametrlaridan hisobot doirasini aniqlash (rol bo'yicha cheklangan) */
export async function resolveReportScope(
  supabase: SupabaseClient,
  profile: Profile,
  params: Record<string, string | string[] | undefined>,
) {
  const isAdmin = profile.role === "admin";
  const get = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const rawType = get("type");
  let type: ReportType = rawType === "homework" ? "homework" : rawType === "debts" ? "debts" : "attendance";
  if (type === "debts" && !isAdmin) type = "attendance";

  const today = todayTashkent();
  const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  let from = valid(get("from")) ? get("from") : monthStart(today);
  let to = valid(get("to")) ? get("to") : monthEnd(today);
  if (from > to) [from, to] = [to, from];

  let q = supabase.from("groups").select("id, name, status").order("status").order("name");
  if (!isAdmin) q = q.eq("teacher_id", profile.id);
  const { data: groups } = await q;
  const allowed = (groups ?? []).map((g) => g.id);
  const groupId = allowed.includes(get("group")) ? get("group") : "";

  return {
    type,
    from,
    to,
    groupId,
    groups: groups ?? [],
    groupIds: groupId ? [groupId] : allowed,
    isAdmin,
  };
}
