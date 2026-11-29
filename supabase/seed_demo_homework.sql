-- DEMO uy vazifalari: demo guruhlarga (dilnoza/jasur/malika) 5 tadan vazifa va natijalar.
-- Demo guruhlar o'chirilganda (clear_demo.sql) bular ham o'chadi.
do $$
declare
  g record;
  i int;
  hid uuid;
  due date;
  titles text[] := array['Mavzu bo''yicha mashqlar','Lug''at yodlash','Test tayyorgarligi','Takrorlash vazifasi','Mustaqil ish'];
begin
  perform setseed(0.7);
  for g in
    select gr.id, gr.name, gr.teacher_id from public.groups gr
    join public.profiles p on p.id = gr.teacher_id
    where p.username in ('dilnoza', 'jasur', 'malika')
  loop
    for i in 1..5 loop
      due := public.today_tashkent() - (5 - i) * 6 - 2;
      insert into public.homeworks (group_id, title, description, given_at, due_date, max_score, created_by)
      values (g.id, titles[i] || ' #' || i, 'Darslikdagi ' || (10 + i) || '-bo''lim, 1–' || (4 + i) || ' mashqlar.', due - 3, due,
              case when i % 2 = 0 then 10 else null end, g.teacher_id)
      returning id into hid;
      -- oxirgi vazifa hali tekshirilmagan (muddati o'tgan bo'lsa ham)
      continue when i = 5;
      insert into public.homework_results (homework_id, student_id, status, score, is_late, checked_by, checked_at)
      select hid, gs.student_id,
        case when r < 0.72 then 'done' when r < 0.86 then 'partial' else 'missed' end,
        case when i % 2 = 0 then case when r < 0.72 then 7 + floor(random() * 4)::int when r < 0.86 then 4 + floor(random() * 3)::int else 0 end end,
        r between 0.65 and 0.72,
        g.teacher_id, (due + 1)::timestamptz
      from (
        select gs.student_id, random() as r from public.group_students gs
        join public.students s on s.id = gs.student_id
        where gs.group_id = g.id and gs.left_at is null and s.status = 'active' and gs.joined_at <= due
      ) gs;
    end loop;
  end loop;

  -- Ketma-ket vazifa bajarmagan namuna (bosh sahifadagi ogohlantirish uchun)
  update public.homework_results set status = 'missed', score = case when score is null then null else 0 end
  where student_id = (select id from public.students where full_name = 'Javohir Toshmatov' and note like 'DEMO%' limit 1);
end $$;
