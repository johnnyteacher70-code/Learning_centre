-- Mutanosib summani 1000 so'mgacha yaxlitlash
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
      else (round(
        b.full_amount::numeric
        * public.count_lesson_days(b.weekdays, b.starts_on, m_end)
        / public.count_lesson_days(b.weekdays, m, m_end)
        / 1000
      ) * 1000)::bigint
    end
  from base b
  on conflict (student_id, group_id, month) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end $$;
