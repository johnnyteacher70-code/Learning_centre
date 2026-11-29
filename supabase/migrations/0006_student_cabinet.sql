-- 3-bosqich: o'quvchi / ota-ona kabineti. Faqat o'qish huquqi, faqat o'z ma'lumoti.

alter table public.profiles add column if not exists student_id uuid unique references public.students(id) on delete cascade;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'teacher', 'student'));
alter table public.profiles add constraint profiles_student_link check ((role = 'student') = (student_id is not null));

create or replace function public.my_student_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select student_id from public.profiles where id = auth.uid() and role = 'student' and is_active
$$;

create or replace function public.is_my_group(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_students gs
    where gs.group_id = gid and gs.student_id = public.my_student_id()
  )
$$;

revoke execute on function public.my_student_id() from public, anon;
revoke execute on function public.is_my_group(uuid) from public, anon;
grant execute on function public.my_student_id() to authenticated;
grant execute on function public.is_my_group(uuid) to authenticated;

-- O'quvchi faqat o'zini, o'z guruhlarini va o'z natijalarini ko'radi
create policy students_self on public.students for select to authenticated using (id = public.my_student_id());
create policy gs_self on public.group_students for select to authenticated using (student_id = public.my_student_id());
create policy groups_self on public.groups for select to authenticated using (public.is_my_group(id));
create policy lessons_self on public.lessons for select to authenticated using (public.is_my_group(group_id));
create policy attendance_self on public.attendance for select to authenticated using (student_id = public.my_student_id());
create policy homeworks_self on public.homeworks for select to authenticated using (public.is_my_group(group_id));
create policy hwr_self on public.homework_results for select to authenticated using (student_id = public.my_student_id());
create policy charges_self on public.monthly_charges for select to authenticated using (student_id = public.my_student_id());
create policy payments_self on public.payments for select to authenticated using (student_id = public.my_student_id());

-- Xodimlar ro'yxati: o'quvchi faqat o'zini va o'z o'qituvchilarini ko'radi
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  public.my_student_id() is null
  or id = auth.uid()
  or exists (select 1 from public.groups g where g.teacher_id = profiles.id and public.is_my_group(g.id))
);

-- Balans: admin hammasini, o'quvchi faqat o'zini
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
where public.is_admin() or s.id = public.my_student_id();

-- Vazifa fayllari: o'quvchi faqat o'qiy oladi (yuklash va o'chirish — faqat xodimlar)
create or replace function public.can_read_group_path(path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  gid uuid;
begin
  begin
    gid := split_part(path, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return public.is_admin() or public.is_group_teacher(gid) or public.is_my_group(gid);
end $$;
revoke execute on function public.can_read_group_path(text) from public, anon;
grant execute on function public.can_read_group_path(text) to authenticated;

drop policy if exists homework_files_select on storage.objects;
create policy homework_files_select on storage.objects for select to authenticated
  using (bucket_id = 'homework' and public.can_read_group_path(name));

-- Admin o'quvchiga kabinet ochadi. Telefon orqali kirish uchun profil telefoni = ota-ona telefoni.
create or replace function public.create_student_account(p_student_id uuid, p_username text, p_password text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := gen_random_uuid();
  uname text := lower(trim(p_username));
  em text := uname || '@edu.local';
  s record;
begin
  if not public.is_admin() then
    raise exception 'Faqat admin uchun';
  end if;
  select full_name, parent_phone into s from public.students where id = p_student_id;
  if not found then
    raise exception 'O''quvchi topilmadi';
  end if;
  if exists (select 1 from public.profiles where student_id = p_student_id) then
    raise exception 'Bu o''quvchining kabineti allaqachon ochilgan';
  end if;
  if length(p_password) < 6 then
    raise exception 'Parol kamida 6 ta belgi bo''lishi kerak';
  end if;
  if uname !~ '^[a-z0-9._-]{3,32}$' then
    raise exception 'Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo''lishi kerak (3-32 ta)';
  end if;
  if exists (select 1 from public.profiles where username = uname) then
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
    jsonb_build_object('full_name', s.full_name), now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());

  insert into public.profiles (id, username, full_name, phone, role, student_id)
  values (uid, uname, s.full_name, s.parent_phone, 'student', p_student_id);
  return uid;
end $$;

revoke execute on function public.create_student_account(uuid, text, text) from public, anon;
grant execute on function public.create_student_account(uuid, text, text) to authenticated;

-- O'quvchi o'chirilsa uning kabinet foydalanuvchisi ham o'chadi
create or replace function public.trg_profiles_delete_auth()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = old.id;
  return null;
end $$;
create trigger trg_student_profile_cleanup after delete on public.profiles
for each row when (old.role = 'student') execute function public.trg_profiles_delete_auth();
