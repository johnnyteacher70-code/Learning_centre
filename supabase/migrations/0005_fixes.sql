-- QA tuzatishlari: K-02, K-05, K-10 (hisobni qayta hisoblash), K-09 (darsni bekor qilish),
-- K-13 (logo), K-14 (telefon bilan kirish), K-17 (balanslar faqat adminga)

-- =========================================================
-- Bitta a'zolik uchun berilgan oydagi to'g'ri summa
-- (qo'shilgan va chiqqan sanaga qarab mutanosib, 1000 so'mgacha yaxlitlangan)
-- =========================================================
create or replace function public.compute_charge_amount(p_gs_id uuid, p_month date)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  m date := date_trunc('month', p_month)::date;
  m_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  starts_on date;
  ends_on date;
  full_amount bigint;
  total int;
  part int;
begin
  select gs.joined_at, gs.left_at, gs.custom_price, gs.discount_percent, g.monthly_price, g.weekdays, g.start_date
  into r
  from public.group_students gs join public.groups g on g.id = gs.group_id
  where gs.id = p_gs_id;
  if not found then return 0; end if;

  starts_on := greatest(r.joined_at, r.start_date);
  ends_on := case when r.left_at is null then m_end else least(m_end, r.left_at - 1) end;
  if starts_on > m_end or ends_on < m or ends_on < starts_on then return 0; end if;

  full_amount := round(coalesce(r.custom_price, r.monthly_price) * (100 - r.discount_percent) / 100.0)::bigint;
  if starts_on <= m and ends_on >= m_end then return full_amount; end if;

  total := public.count_lesson_days(r.weekdays, m, m_end);
  if total = 0 then return full_amount; end if;
  part := public.count_lesson_days(r.weekdays, greatest(starts_on, m), ends_on);
  return (round(full_amount::numeric * part / total / 1000) * 1000)::bigint;
end $$;

revoke execute on function public.compute_charge_amount(uuid, date) from public, anon;

-- Oylik hisoblarni yaratish endi shu funksiyadan foydalanadi
create or replace function public.generate_monthly_charges(p_month date default null)
returns int language plpgsql security definer set search_path = '' as $$
declare
  m date := date_trunc('month', coalesce(p_month, public.today_tashkent()))::date;
  m_end date := (date_trunc('month', coalesce(p_month, public.today_tashkent())) + interval '1 month - 1 day')::date;
  inserted int;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Faqat admin uchun';
  end if;

  insert into public.monthly_charges (student_id, group_id, month, amount)
  select x.student_id, x.group_id, m, x.amount
  from (
    select gs.student_id, gs.group_id, public.compute_charge_amount(gs.id, m) as amount
    from public.group_students gs
    join public.groups g on g.id = gs.group_id
    join public.students s on s.id = gs.student_id
    where g.status = 'active'
      and s.status = 'active'
      and gs.joined_at <= m_end
      and (gs.left_at is null or gs.left_at > m)
      and g.start_date <= m_end
  ) x
  where x.amount > 0
  on conflict (student_id, group_id, month) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end $$;

-- A'zolik o'zgarganda (chiqish, o'tkazish, narx, chegirma) qo'lda o'zgartirilmagan hisoblarni qayta hisoblash
create or replace function public.recalc_membership_charges(p_gs_id uuid, p_from date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  gs record;
  c record;
  amt bigint;
begin
  select student_id, group_id into gs from public.group_students where id = p_gs_id;
  if not found then return; end if;
  for c in
    select id, month from public.monthly_charges
    where student_id = gs.student_id and group_id = gs.group_id and not is_manual
      and month >= date_trunc('month', p_from)::date
  loop
    amt := public.compute_charge_amount(p_gs_id, c.month);
    if amt = 0 then
      delete from public.monthly_charges where id = c.id;
    else
      update public.monthly_charges set amount = amt where id = c.id and amount <> amt;
    end if;
  end loop;
end $$;

revoke execute on function public.recalc_membership_charges(uuid, date) from public, anon, authenticated;

create or replace function public.trg_group_students_recalc()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  from_d date := date_trunc('month', public.today_tashkent())::date;
begin
  if new.left_at is distinct from old.left_at and new.left_at is not null then
    from_d := least(from_d, new.left_at);
  end if;
  if new.joined_at is distinct from old.joined_at then
    from_d := least(from_d, new.joined_at, old.joined_at);
  end if;
  perform public.recalc_membership_charges(new.id, from_d);
  return null;
end $$;

create trigger trg_gs_recalc
after update of left_at, joined_at, custom_price, discount_percent on public.group_students
for each row execute function public.trg_group_students_recalc();

-- Guruh narxi yoki dars kunlari o'zgarsa — joriy oydan boshlab qayta hisoblash
create or replace function public.trg_groups_recalc()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  gs record;
begin
  for gs in select id from public.group_students where group_id = new.id loop
    perform public.recalc_membership_charges(gs.id, public.today_tashkent());
  end loop;
  return null;
end $$;

create trigger trg_groups_recalc
after update of monthly_price, weekdays, start_date on public.groups
for each row execute function public.trg_groups_recalc();

-- =========================================================
-- K-17: balanslar ko'rinishi faqat admin uchun
-- =========================================================
create or replace view public.student_balances with (security_invoker = true) as
select
  s.id as student_id,
  s.full_name,
  s.phone,
  s.parent_name,
  s.parent_phone,
  s.status,
  coalesce(c.total_charged, 0)::bigint as total_charged,
  coalesce(p.total_paid, 0)::bigint as total_paid,
  (coalesce(c.total_charged, 0) - coalesce(p.total_paid, 0))::bigint as debt,
  coalesce(cs.unpaid_months, 0)::int as unpaid_months,
  cs.oldest_unpaid_month
from public.students s
left join (
  select student_id, sum(amount) as total_charged from public.monthly_charges group by student_id
) c on c.student_id = s.id
left join (
  select student_id, sum(amount) as total_paid from public.payments where not is_cancelled group by student_id
) p on p.student_id = s.id
left join (
  select student_id, count(*) as unpaid_months, min(month) as oldest_unpaid_month
  from public.charge_status where status <> 'paid' group by student_id
) cs on cs.student_id = s.id
where public.is_admin();

-- =========================================================
-- K-09: darsni bekor qilish / qayta tiklash
-- =========================================================
create or replace function public.set_lesson_cancelled(p_group_id uuid, p_date date, p_cancelled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_admin() or public.is_group_teacher(p_group_id)) then
    raise exception 'Bu guruhga ruxsat yo''q';
  end if;
  if not public.is_admin() and p_date < public.today_tashkent() - 2 then
    raise exception 'Bu sana uchun faqat admin o''zgartira oladi';
  end if;
  insert into public.lessons (group_id, date, status)
  values (p_group_id, p_date, case when p_cancelled then 'cancelled' else 'held' end)
  on conflict (group_id, date) do update set status = excluded.status;
  if p_cancelled then
    delete from public.attendance a using public.lessons l
    where l.id = a.lesson_id and l.group_id = p_group_id and l.date = p_date;
  end if;
end $$;

-- open_lesson bekor qilingan darsni avtomatik qayta ochmasin
revoke execute on function public.set_lesson_cancelled(uuid, date, boolean) from public, anon;
grant execute on function public.set_lesson_cancelled(uuid, date, boolean) to authenticated;

-- =========================================================
-- K-14: telefon raqami yoki login bilan kirish
-- =========================================================
create or replace function public.login_username(p_identifier text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  digits text := regexp_replace(coalesce(p_identifier, ''), '\D', '', 'g');
  found_username text;
  n int;
begin
  if length(digits) >= 9 and p_identifier !~ '[A-Za-z]' then
    select count(*), min(username) into n, found_username
    from public.profiles
    where is_active and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) = right(digits, 9);
    if n = 1 then return found_username; end if;
    return null;
  end if;
  return lower(trim(p_identifier));
end $$;

revoke execute on function public.login_username(text) from public;
grant execute on function public.login_username(text) to anon, authenticated;

-- =========================================================
-- K-13: markaz logotipi
-- =========================================================
alter table public.settings add column if not exists logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy branding_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and public.is_admin());
create policy branding_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'branding' and public.is_admin());
create policy branding_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'branding' and public.is_admin());

-- Kirish sahifasi uchun markaz nomi va logotipi (kirmasdan ham ko'rinadi)
create or replace function public.public_branding()
returns table (center_name text, logo_url text) language sql stable security definer set search_path = '' as $$
  select center_name, logo_url from public.settings where id = 1
$$;
grant execute on function public.public_branding() to anon, authenticated;
