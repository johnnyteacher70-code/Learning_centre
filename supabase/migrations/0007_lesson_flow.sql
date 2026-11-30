-- Dars jarayoni: o'qituvchi darsni boshlaydi, davomat qiladi va darsni tugatadi.

alter table public.lessons add column if not exists started_at timestamptz;
alter table public.lessons add column if not exists ended_at timestamptz;
alter table public.lessons add column if not exists started_by uuid references public.profiles(id) on delete set null;
alter table public.lessons add column if not exists ended_by uuid references public.profiles(id) on delete set null;
alter table public.lessons drop constraint if exists lessons_end_after_start;
alter table public.lessons add constraint lessons_end_after_start check (ended_at is null or (started_at is not null and ended_at >= started_at));

-- p_phase: 'start' — darsni boshlash, 'finish' — tugatish, 'reopen' — tugagan darsni qayta ochish.
-- Faqat bugungi dars uchun; admin yoki guruh o'qituvchisi.
create or replace function public.set_lesson_phase(p_group_id uuid, p_phase text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  d date := public.today_tashkent();
  v_id uuid;
  v_status text;
  v_started timestamptz;
  v_ended timestamptz;
  n int;
begin
  if not (public.is_admin() or public.is_group_teacher(p_group_id)) then
    raise exception 'Bu guruhga ruxsat yo''q';
  end if;
  if not exists (select 1 from public.groups where id = p_group_id and status = 'active') then
    raise exception 'Guruh faol emas';
  end if;

  select id, status, started_at, ended_at into v_id, v_status, v_started, v_ended
  from public.lessons where group_id = p_group_id and date = d;

  if p_phase = 'start' then
    if v_status = 'cancelled' then
      raise exception 'Bugungi dars bekor qilingan. Avval uni tiklang';
    end if;
    if v_ended is not null then
      raise exception 'Bugungi dars allaqachon tugagan';
    end if;
    insert into public.lessons (group_id, date, status, started_at, started_by)
    values (p_group_id, d, 'held', now(), auth.uid())
    on conflict (group_id, date) do update
      set status = 'held',
          started_at = coalesce(public.lessons.started_at, now()),
          started_by = coalesce(public.lessons.started_by, auth.uid())
    returning id into v_id;
    return v_id;

  elsif p_phase = 'finish' then
    if v_id is null or v_started is null then
      raise exception 'Dars hali boshlanmagan';
    end if;
    if v_ended is not null then
      return v_id;
    end if;
    select count(*) into n from public.attendance where lesson_id = v_id;
    if n = 0 then
      raise exception 'Darsni tugatishdan oldin davomatni saqlang';
    end if;
    update public.lessons set ended_at = now(), ended_by = auth.uid() where id = v_id;
    return v_id;

  elsif p_phase = 'reopen' then
    if v_id is null or v_ended is null then
      raise exception 'Dars tugatilmagan';
    end if;
    update public.lessons set ended_at = null, ended_by = null where id = v_id;
    return v_id;
  end if;

  raise exception 'Noto''g''ri amal';
end $$;

revoke execute on function public.set_lesson_phase(uuid, text) from public, anon;
grant execute on function public.set_lesson_phase(uuid, text) to authenticated;
