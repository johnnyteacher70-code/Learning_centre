export const WEEKDAYS = [
  { value: 1, short: "Du", long: "Dushanba" },
  { value: 2, short: "Se", long: "Seshanba" },
  { value: 3, short: "Cho", long: "Chorshanba" },
  { value: 4, short: "Pa", long: "Payshanba" },
  { value: 5, short: "Ju", long: "Juma" },
  { value: 6, short: "Sha", long: "Shanba" },
  { value: 7, short: "Ya", long: "Yakshanba" },
];

const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];
const MONTHS_CAP = MONTHS.map((m) => m[0].toUpperCase() + m.slice(1));

export function formatMoney(value: number | null | undefined) {
  const n = Math.round(Number(value ?? 0));
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "−" : ""}${s} so'm`;
}

/** "2026-11-29" → "29 noyabr 2026" */
export function formatDate(iso: string | null | undefined, withYear = true) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** "2026-11-01" → "Noyabr 2026" */
export function formatMonth(iso: string) {
  const [y, m] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS_CAP[m - 1]} ${y}`;
}

export function formatWeekdays(days: number[] | null | undefined) {
  if (!days || days.length === 0) return "—";
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS.find((w) => w.value === d)?.short ?? "")
    .join(", ");
}

export function formatTime(t: string | null | undefined) {
  return t ? t.slice(0, 5) : "";
}

/** Toshkent vaqti bo'yicha bugungi sana, "YYYY-MM-DD" */
export function todayTashkent() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO hafta kuni: 1 = Dushanba ... 7 = Yakshanba */
export function isoWeekday(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export function monthStart(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function monthEnd(iso: string) {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return d.toISOString().slice(0, 10);
}

export function shiftMonth(iso: string, delta: number) {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
}

export const STUDENT_STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: "Faol", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  paused: { label: "To'xtatgan", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  left: { label: "Ketgan", cls: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
};

export const ATTENDANCE_STATUS: Record<string, { label: string; short: string; cls: string }> = {
  present: { label: "Keldi", short: "+", cls: "bg-emerald-600 text-white" },
  absent: { label: "Kelmadi", short: "−", cls: "bg-red-600 text-white" },
  late: { label: "Kechikdi", short: "K", cls: "bg-amber-500 text-white" },
  excused: { label: "Sababli", short: "S", cls: "bg-sky-600 text-white" },
};

export const CHARGE_STATUS: Record<string, { label: string; cls: string }> = {
  paid: { label: "To'langan", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  partial: { label: "Qisman", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  unpaid: { label: "To'lanmagan", cls: "bg-red-50 text-red-700 ring-red-200" },
};

export function parseMoney(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "").replace(/[\s,]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

export function str(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

/** Vaqt tamg'asidan Toshkent vaqti bo'yicha "14:05" */
export function formatClock(iso: string | null | undefined) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** Davomiylik: "1 soat 25 daqiqa" */
export function formatDuration(fromIso: string, toIso: string | Date = new Date()) {
  const ms = Math.max(0, new Date(toIso).getTime() - new Date(fromIso).getTime());
  const total = Math.floor(ms / 60000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} daqiqa`;
  return m ? `${h} soat ${m} daqiqa` : `${h} soat`;
}
