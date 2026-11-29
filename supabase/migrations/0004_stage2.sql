-- 2-bosqich: uy vazifalari (V), bayram kunlari (S-03), vazifa fayllari

-- =========================================================
-- Uy vazifalari
-- =========================================================
create table public.homeworks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null,
  description text,
  file_path text,
  file_name text,
  given_at date not null default public.today_tashkent(),
  due_date date not null,
  max_score int check (max_score is null or max_score between 1 and 1000),
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date >= given_at)
);

create table public.homework_results (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homeworks(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('done', 'partial', 'missed')),
  score int check (score is null or score >= 0),
  is_late boolean not null default false,
  comment text,
  checked_by uuid references public.profiles(id) default auth.uid(),
  checked_at timestamptz not null default now(),
  unique (homework_id, student_id)
);

create index on public.homeworks (group_id, due_date desc);
create index on public.homework_results (student_id);

create trigger trg_homeworks_updated before update on public.homeworks for each row execute function public.set_updated_at();

alter table public.homeworks enable row level security;
alter table public.homework_results enable row level security;

create policy hw_admin on public.homeworks for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy hw_teacher on public.homeworks for all to authenticated
  using (public.is_group_teacher(group_id)) with check (public.is_group_teacher(group_id));

create policy hwr_admin on public.homework_results for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy hwr_teacher on public.homework_results for all to authenticated
  using (exists (select 1 from public.homeworks h where h.id = homework_id and public.is_group_teacher(h.group_id)))
  with check (
    exists (select 1 from public.homeworks h where h.id = homework_id and public.is_group_teacher(h.group_id))
    and public.teaches_student(student_id)
  );

-- =========================================================
-- Bayram va dam olish kunlari (S-03)
-- =========================================================
create table public.holidays (
  date date primary key,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.holidays enable row level security;
create policy holidays_select on public.holidays for select to authenticated using (true);
create policy holidays_admin on public.holidays for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Mutanosib hisobda bayram kunlari dars kuni hisoblanmaydi
create or replace function public.count_lesson_days(wd int[], from_d date, to_d date)
returns int language sql stable set search_path = '' as $$
  select count(*)::int
  from generate_series(from_d, to_d, interval '1 day') d
  where extract(isodow from d)::int = any (wd)
    and not exists (select 1 from public.holidays h where h.date = d::date)
$$;

-- =========================================================
-- Vazifa fayllari: xususiy bucket, yo'l = <group_id>/<fayl>
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('homework', 'homework', false, 10485760)
on conflict (id) do nothing;

create or replace function public.can_access_group_path(path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  gid uuid;
begin
  begin
    gid := split_part(path, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return public.is_admin() or public.is_group_teacher(gid);
end $$;

revoke execute on function public.can_access_group_path(text) from public, anon;
grant execute on function public.can_access_group_path(text) to authenticated;

create policy homework_files_select on storage.objects for select to authenticated
  using (bucket_id = 'homework' and public.can_access_group_path(name));
create policy homework_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'homework' and public.can_access_group_path(name));
create policy homework_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'homework' and public.can_access_group_path(name));
