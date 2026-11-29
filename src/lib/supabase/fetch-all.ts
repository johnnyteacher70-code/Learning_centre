/**
 * Supabase (PostgREST) bitta so'rovda ko'pi bilan 1000 qator qaytaradi.
 * Bu yordamchi so'rovni sahifalab, barcha qatorlarni yig'ib beradi.
 * So'rovda barqaror tartib (.order) bo'lishi shart, aks holda qatorlar takrorlanishi mumkin.
 */
const PAGE = 1000;
const MAX_ROWS = 100_000;

type Result<T> = { data: T[] | null; error: { message: string } | null };

export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<Result<T>>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    out.push(...data);
    if (data.length < PAGE) break;
  }
  return out;
}

/** Ro'yxatni bo'laklarga ajratish (`.in()` filtri uchun URL juda uzun bo'lmasin) */
export function chunk<T>(items: T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
