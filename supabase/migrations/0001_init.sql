-- EDU Platform: 1-bosqich (MVP) sxemasi
-- Guruhlar, o'quvchilar, davomat, qarzdorlik

create extension if not exists pgcrypto with schema extensions;

-- =========================================================
-- Jadvallar
-- =========================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null,
  phone text,
  role text not null check (role in ('admin', 'teacher')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  center_name text not null default 'O''quv markaz',
  absence_threshold int not null default 3,
  debt_months_threshold int not null default 2,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  parent_name text,
  parent_phone text not null,
  birth_date date,
  status text not null default 'active' check (status in ('active', 'paused', 'left')),
  left_at date,
  left_reason text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text,
  teacher_id uuid references public.profiles(id) on delete set null,
  weekdays int[] not null default '{}', -- 1 = Dushanba ... 7 = Yakshanba
  start_time time,
  monthly_price bigint not null default 0 check (monthly_price >= 0),
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_students (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  joined_at date not null default current_date,
  left_at date,
  custom_price bigint check (custom_price is null or custom_price >= 0),
  discount_percent int not null default 0 check (discount_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, student_id)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  date date not null,
  status text not null default 'held' check (status in ('planned', 'held', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (group_id, date)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  marked_by uuid references public.profiles(id) default auth.uid(),
  marked_at timestamptz not null default now(),
  unique (lesson_id, student_id)
);

create table public.monthly_charges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  amount bigint not null check (amount >= 0),
  is_manual boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, group_id, month)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  amount bigint not null check (amount > 0),
  paid_at date not null default current_date,
  method text not null default 'cash' check (method in ('cash', 'card')),
  note text,
  is_cancelled boolean not null default false,
  cancel_reason text,
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid,
  action text not null,
  old_value jsonb,
  new_value jsonb,
  user_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index on public.groups (teacher_id);
create index on public.group_students (student_id);
create index on public.lessons (group_id, date);
create index on public.attendance (student_id);
create index on public.monthly_charges (student_id, month);
create index on public.payments (student_id);

-- =========================================================
-- Yordamchi funksiyalar
-- =========================================================

create or replace function public.today_tashkent()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Tashkent')::date
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  )
$$;

create or replace function public.is_group_teacher(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.groups g
    join public.profiles p on p.id = g.teacher_id
    where g.id = gid and g.teacher_id = auth.uid() and p.is_active
  )
$$;

create or replace function public.teaches_student(sid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_students gs
    join public.groups g on g.id = gs.group_id
    where gs.student_id = sid and g.teacher_id = auth.uid()
  )
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_students_updated before update on public.students for each row execute function public.set_updated_at();
create trigger trg_groups_updated before update on public.groups for each row execute function public.set_updated_at();
create trigger trg_group_students_updated before update on public.group_students for each row execute function public.set_updated_at();
create trigger trg_charges_updated before update on public.monthly_charges for each row execute function public.set_updated_at();

-- Audit (D-05, Q-07, TZ 7-bo'lim)
create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (table_name, record_id, action, old_value, new_value)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then old.id else new.id end), null),
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

create trigger trg_audit_attendance after insert or update or delete on public.attendance for each row execute function public.write_audit();
create trigger trg_audit_payments after insert or update or delete on public.payments for each row execute function public.write_audit();
create trigger trg_audit_charges after insert or update or delete on public.monthly_charges for each row execute function public.write_audit();

-- =========================================================
-- Qarzdorlik: oylik hisoblar (Q-01, Q-02, Q-08)
-- =========================================================

-- Berilgan oraliqdagi guruh dars kunlari soni
create or replace function public.count_lesson_days(wd int[], from_d date, to_d date)
returns int language sql immutable set search_path = '' as $$
  select count(*)::int
  from generate_series(from_d, to_d, interval '1 day') d
  where extract(isodow from d)::int = any (wd)
$$;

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

  with base as (
    select
      gs.student_id,
      gs.group_id,
      round(coalesce(gs.custom_price, g.monthly_price) * (100 - gs.discount_percent) / 100.0)::bigint as full_amount,
      g.weekdays,
      greatest(gs.joined_at, g.start_date) as starts_on
    from public.group_students gs
    join public.groups g on g.id = gs.group_id
    join public.students s on s.id = gs.student_id
    where g.status = 'active'
      and s.status = 'active'
      and gs.joined_at <= m_end
      and (gs.left_at is null or gs.left_at >= m)
      and g.start_date <= m_end
  )
  insert into public.monthly_charges (student_id, group_id, month, amount)
  select
    b.student_id,
    b.group_id,
    m,
    case
      when b.starts_on <= m then b.full_amount
      when public.count_lesson_days(b.weekdays, m, m_end) = 0 then b.full_amount
      else round(
        b.full_amount::numeric
        * public.count_lesson_days(b.weekdays, b.starts_on, m_end)
        / public.count_lesson_days(b.weekdays, m, m_end)
      )::bigint
    end
  from base b
  on conflict (student_id, group_id, month) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end $$;

-- Har bir hisobning holati: to'lovlar eng eski hisobdan boshlab yopiladi (Q-03, Q-06)
create view public.charge_status with (security_invoker = true) as
with paid as (
  select student_id, coalesce(sum(amount), 0)::bigint as total_paid
  from public.payments
  where not is_cancelled
  group by student_id
),
ordered as (
  select
    c.*,
    sum(c.amount) over (partition by c.student_id order by c.month, c.created_at, c.id) as cumulative
  from public.monthly_charges c
)
select
  o.id,
  o.student_id,
  o.group_id,
  o.month,
  o.amount,
  o.is_manual,
  least(o.amount, greatest(0, coalesce(p.total_paid, 0) - (o.cumulative - o.amount)))::bigint as paid_amount,
  (o.amount - least(o.amount, greatest(0, coalesce(p.total_paid, 0) - (o.cumulative - o.amount))))::bigint as remaining,
  case
    when coalesce(p.total_paid, 0) >= o.cumulative then 'paid'
    when coalesce(p.total_paid, 0) > o.cumulative - o.amount then 'partial'
    else 'unpaid'
  end as status
from ordered o
left join paid p on p.student_id = o.student_id;

-- O'quvchi balansi (Q-04, Q-05)
create view public.student_balances with (security_invoker = true) as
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
) cs on cs.student_id = s.id;

-- =========================================================
-- Davomat: darsni ochish (D-01, D-02)
-- =========================================================

create or replace function public.open_lesson(p_group_id uuid, p_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  lid uuid;
begin
  if not (public.is_admin() or public.is_group_teacher(p_group_id)) then
    raise exception 'Bu guruhga ruxsat yo''q';
  end if;
  if not public.is_admin() and p_date < public.today_tashkent() - 2 then
    raise exception 'Bu sana uchun davomatni faqat admin o''zgartira oladi';
  end if;
  if p_date > public.today_tashkent() then
    raise exception 'Kelajakdagi sana uchun davomat qilib bo''lmaydi';
  end if;

  insert into public.lessons (group_id, date)
  values (p_group_id, p_date)
  on conflict (group_id, date) do update set status = case when public.lessons.status = 'cancelled' then 'cancelled' else 'held' end
  returning id into lid;
  return lid;
end $$;

-- =========================================================
-- Xodimlar akkauntlari (A-02, A-03, A-04)
-- =========================================================

create or replace function public.create_staff_user(
  p_username text, p_password text, p_full_name text, p_phone text, p_role text default 'teacher'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := gen_random_uuid();
  em text := lower(trim(p_username)) || '@edu.local';
begin
  if not public.is_admin() then
    raise exception 'Faqat admin uchun';
  end if;
  if p_role not in ('admin', 'teacher') then
    raise exception 'Noto''g''ri rol';
  end if;
  if length(p_password) < 6 then
    raise exception 'Parol kamida 6 ta belgi bo''lishi kerak';
  end if;
  if lower(trim(p_username)) !~ '^[a-z0-9._-]{3,32}$' then
    raise exception 'Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo''lishi kerak (3-32 ta)';
  end if;
  if exists (select 1 from public.profiles where username = lower(trim(p_username))) then
    raise exception 'Bu login band';
  end if;

  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', em,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name), now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
    'email', now(), now(), now()
  );

  insert into public.profiles (id, username, full_name, phone, role)
  values (uid, lower(trim(p_username)), p_full_name, p_phone, p_role);

  return uid;
end $$;

create or replace function public.reset_staff_password(p_user_id uuid, p_password text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Faqat admin uchun';
  end if;
  if length(p_password) < 6 then
    raise exception 'Parol kamida 6 ta belgi bo''lishi kerak';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_user_id;
end $$;

create or replace function public.set_staff_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Faqat admin uchun';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'O''zingizni bloklay olmaysiz';
  end if;
  update public.profiles set is_active = p_active where id = p_user_id;
  update auth.users
  set banned_until = case when p_active then null else 'infinity'::timestamptz end
  where id = p_user_id;
end $$;

revoke execute on function public.generate_monthly_charges(date) from public, anon;
revoke execute on function public.create_staff_user(text, text, text, text, text) from public, anon;
revoke execute on function public.reset_staff_password(uuid, text) from public, anon;
revoke execute on function public.set_staff_active(uuid, boolean) from public, anon;
revoke execute on function public.open_lesson(uuid, date) from public, anon;
grant execute on function public.generate_monthly_charges(date) to authenticated;
grant execute on function public.create_staff_user(text, text, text, text, text) to authenticated;
grant execute on function public.reset_staff_password(uuid, text) to authenticated;
grant execute on function public.set_staff_active(uuid, boolean) to authenticated;
grant execute on function public.open_lesson(uuid, date) to authenticated;

-- =========================================================
-- RLS (TZ 3-bo'lim)
-- =========================================================

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.students enable row level security;
alter table public.groups enable row level security;
alter table public.group_students enable row level security;
alter table public.lessons enable row level security;
alter table public.attendance enable row level security;
alter table public.monthly_charges enable row level security;
alter table public.payments enable row level security;
alter table public.audit_log enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_admin_update on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- settings
create policy settings_select on public.settings for select to authenticated using (true);
create policy settings_admin on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- students
create policy students_admin on public.students for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy students_teacher_select on public.students for select to authenticated using (public.teaches_student(id));

-- groups
create policy groups_admin on public.groups for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy groups_teacher_select on public.groups for select to authenticated using (teacher_id = auth.uid());

-- group_students
create policy gs_admin on public.group_students for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy gs_teacher_select on public.group_students for select to authenticated using (public.is_group_teacher(group_id));

-- lessons
create policy lessons_admin on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy lessons_teacher_select on public.lessons for select to authenticated using (public.is_group_teacher(group_id));

-- attendance
create policy att_admin on public.attendance for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy att_teacher_select on public.attendance for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and public.is_group_teacher(l.group_id)));
create policy att_teacher_insert on public.attendance for insert to authenticated
  with check (exists (
    select 1 from public.lessons l
    where l.id = lesson_id and public.is_group_teacher(l.group_id) and l.date >= public.today_tashkent() - 2
  ) and public.teaches_student(student_id));
create policy att_teacher_update on public.attendance for update to authenticated
  using (exists (
    select 1 from public.lessons l
    where l.id = lesson_id and public.is_group_teacher(l.group_id) and l.date >= public.today_tashkent() - 2
  ))
  with check (exists (
    select 1 from public.lessons l
    where l.id = lesson_id and public.is_group_teacher(l.group_id) and l.date >= public.today_tashkent() - 2
  ));

-- qarzdorlik: faqat admin
create policy charges_admin on public.monthly_charges for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy payments_admin on public.payments for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy audit_admin_select on public.audit_log for select to authenticated using (public.is_admin());

-- =========================================================
-- Rejalashtirilgan vazifa: har kuni 00:05 (Toshkent) oylik hisoblarni yaratish.
-- Takroriy ishga tushish xavfsiz (on conflict do nothing).
-- =========================================================
create extension if not exists pg_cron;
select cron.schedule('monthly-charges', '5 19 * * *', $$select public.generate_monthly_charges(null)$$);
