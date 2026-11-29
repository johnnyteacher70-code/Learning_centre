import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveReportScope } from "@/lib/report-scope";
import { attendanceReport, debtReport, homeworkReport, type AttendanceRow, type DebtMonthRow, type DebtorRow, type HomeworkRow } from "@/lib/reports";
import { addSheet, newWorkbook, workbookResponse } from "@/lib/excel";
import { formatDate, formatMonth } from "@/lib/format";
import type { Profile } from "@/lib/auth";

/** H-01, H-02: hisobotni Excel (.xlsx) faylga yuklab olish */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return new Response("Kirish talab qilinadi", { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (!profile?.is_active || profile.role === "student") return new Response("Ruxsat yo'q", { status: 403 });

  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const scope = await resolveReportScope(supabase, profile as Profile, params);
  const groupName = scope.groupId ? scope.groups.find((g) => g.id === scope.groupId)?.name : "Hamma guruhlar";
  const period = `${formatDate(scope.from)} — ${formatDate(scope.to)}`;
  const wb = newWorkbook();
  let base = "hisobot";

  if (scope.type === "attendance") {
    base = "davomat";
    const rows = await attendanceReport(supabase, scope);
    addSheet<AttendanceRow>(wb, "Davomat", `Davomat · ${groupName} · ${period}`, [
      { header: "O'quvchi", width: 28, value: (r) => r.name },
      { header: "Guruh", width: 26, value: (r) => r.group },
      { header: "Darslar", width: 10, value: (r) => r.lessons },
      { header: "Keldi", width: 9, value: (r) => r.present },
      { header: "Kechikdi", width: 10, value: (r) => r.late },
      { header: "Kelmadi", width: 10, value: (r) => r.absent },
      { header: "Sababli", width: 10, value: (r) => r.excused },
      { header: "Davomat", width: 11, value: (r) => r.pct, percent: true },
    ], rows);
  } else if (scope.type === "homework") {
    base = "vazifalar";
    const rows = await homeworkReport(supabase, scope);
    addSheet<HomeworkRow>(wb, "Vazifalar", `Vazifalar · ${groupName} · ${period}`, [
      { header: "O'quvchi", width: 28, value: (r) => r.name },
      { header: "Guruh", width: 26, value: (r) => r.group },
      { header: "Vazifalar", width: 11, value: (r) => r.assigned },
      { header: "Bajardi", width: 10, value: (r) => r.done },
      { header: "Qisman", width: 10, value: (r) => r.partial },
      { header: "Bajarmadi", width: 11, value: (r) => r.missed },
      { header: "Tekshirilmagan", width: 14, value: (r) => r.unchecked },
      { header: "Kech topshirgan", width: 15, value: (r) => r.late },
      { header: "O'rtacha ball", width: 13, value: (r) => r.avgScore, percent: true },
      { header: "Bajarish", width: 11, value: (r) => r.pct, percent: true },
    ], rows);
  } else {
    base = "qarzdorlik";
    const { months, debtors } = await debtReport(supabase, scope);
    addSheet<DebtMonthRow>(wb, "Oylar", `Qarzdorlik oylar bo'yicha · ${groupName} · ${period}`, [
      { header: "Oy", width: 16, value: (r) => formatMonth(r.month) },
      { header: "Hisoblangan", width: 18, value: (r) => r.charged, money: true },
      { header: "To'langan", width: 18, value: (r) => r.paid, money: true },
      { header: "Qoldiq", width: 18, value: (r) => r.remaining, money: true },
      { header: "Shu oydagi tushum", width: 20, value: (r) => r.collected, money: true },
    ], months);
    addSheet<DebtorRow>(wb, "Qarzdorlar", `Joriy qarzdorlar · ${groupName}`, [
      { header: "O'quvchi", width: 28, value: (r) => r.name },
      { header: "Guruh", width: 30, value: (r) => r.groups },
      { header: "Ota-ona telefoni", width: 20, value: (r) => r.parentPhone },
      { header: "Qarz oylari", width: 12, value: (r) => r.months },
      { header: "Qarz", width: 18, value: (r) => r.debt, money: true },
    ], debtors);
  }

  return workbookResponse(wb, `${base}_${scope.from}_${scope.to}.xlsx`);
}
