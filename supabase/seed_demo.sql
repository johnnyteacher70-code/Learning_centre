-- DEMO ma'lumotlar: 3 o'qituvchi, 5 guruh, 32 o'quvchi, sentabr–noyabr davomati, hisoblar va to'lovlar.
-- Barcha o'quvchilarning izohida "DEMO" yozilgan. O'chirish uchun: supabase/clear_demo.sql
-- O'qituvchilar paroli: ADMIN_LOGIN.local.md faylida.

do $$
declare
  pw constant text := 'demo-zd6umk';
  t_dilnoza uuid := gen_random_uuid();
  t_jasur uuid := gen_random_uuid();
  t_malika uuid := gen_random_uuid();
  g uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  names text[] := array[
    'Azizbek Karimov','Madina Yusupova','Sardor Aliyev','Nilufar Rashidova','Javohir Toshmatov','Shahzoda Ergasheva',
    'Bekzod Nazarov','Kamola Abdullayeva','Ulug''bek Saidov','Dildora Mirzayeva','Otabek Qodirov','Sevara Xolmatova',
    'Jamshid Rahmonov','Gulnoza Ismoilova','Doniyor Yo''ldoshev','Malohat Sobirova','Sherzod Usmonov','Zarina Hamidova',
    'Abdulloh Murodov','Mohinur Jo''rayeva','Islom Fayzullayev','Charos Nematova','Behruz Islomov','Feruza Ahmedova',
    'Asilbek Sultonov','Laylo Komilova','Muhammadali Valiyev','Robiya Tursunova','Shohruh Olimov','Nodira Zokirova',
    'Firdavs Mahmudov','Oydin Hasanova'];
  parents text[] := array['Karim','Yusuf','Ali','Rashid','Toshmat','Ergash','Nazar','Abdulla','Said','Mirza','Qodir','Xolmat',
    'Rahmon','Ismoil','Yo''ldosh','Sobir','Usmon','Hamid','Murod','Jo''ra','Fayzulla','Nemat','Islom','Ahmad',
    'Sulton','Komil','Vali','Tursun','Olim','Zokir','Mahmud','Hasan'];
  -- har bir o'quvchi qaysi guruh(lar)da: 1..5
  grp int[] := array[1,1,1,1,1,1,1, 2,2,2,2,2,2, 3,3,3,3,3,3,3, 4,4,4,4,4,4, 5,5,5,5,5,5];
  s uuid[] := '{}';
  sid uuid;
  i int;
  d date;
  lid uuid;
  m date;
  owed bigint;
  cat text;
begin
  perform setseed(0.42);

  -- O'qituvchilar
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  select u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.login || '@edu.local',
         extensions.crypt(pw, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
         jsonb_build_object('full_name', u.full_name), now(), now(), '', '', '', ''
  from (values (t_dilnoza, 'dilnoza', 'Dilnoza Karimova'), (t_jasur, 'jasur', 'Jasur Tursunov'), (t_malika, 'malika', 'Malika Rahimova')) as u(id, login, full_name);

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.login || '@edu.local', 'email_verified', true), 'email', now(), now(), now()
  from (values (t_dilnoza, 'dilnoza'), (t_jasur, 'jasur'), (t_malika, 'malika')) as u(id, login);

  insert into public.profiles (id, username, full_name, phone, role) values
    (t_dilnoza, 'dilnoza', 'Dilnoza Karimova', '+998 90 111 22 33', 'teacher'),
    (t_jasur, 'jasur', 'Jasur Tursunov', '+998 91 222 33 44', 'teacher'),
    (t_malika, 'malika', 'Malika Rahimova', '+998 93 333 44 55', 'teacher');

  -- Guruhlar
  insert into public.groups (id, name, subject, teacher_id, weekdays, start_time, monthly_price, start_date) values
    (g[1], 'Ingliz tili A1 — ertalab', 'Ingliz tili', t_dilnoza, '{1,3,5}', '09:00', 500000, '2026-09-01'),
    (g[2], 'Ingliz tili B1 — kechki', 'Ingliz tili', t_dilnoza, '{2,4,6}', '17:00', 600000, '2026-09-01'),
    (g[3], 'Matematika — DTM tayyorlov', 'Matematika', t_jasur, '{1,3,5}', '15:00', 450000, '2026-09-01'),
    (g[4], 'Matematika — 7-8 sinf', 'Matematika', t_jasur, '{2,4,6}', '14:00', 400000, '2026-09-01'),
    (g[5], 'Kompyuter savodxonligi', 'IT', t_malika, '{6,7}', '10:00', 550000, '2026-09-05');

  -- O'quvchilar
  for i in 1..32 loop
    sid := gen_random_uuid();
    s := s || sid;
    insert into public.students (id, full_name, phone, parent_name, parent_phone, birth_date, note)
    values (
      sid, names[i],
      case when i % 3 = 0 then null else '+998 9' || (i % 10) || ' ' || lpad((100 + i * 7)::text, 3, '0') || ' ' || lpad((10 + i)::text, 2, '0') || ' ' || lpad((40 + i)::text, 2, '0') end,
      parents[i] || ' aka',
      '+998 9' || ((i + 3) % 10) || ' ' || lpad((200 + i * 11)::text, 3, '0') || ' ' || lpad((20 + i)::text, 2, '0') || ' ' || lpad((50 + i)::text, 2, '0'),
      date '2008-01-01' + (i * 97 % 2500),
      'DEMO'
    );
    insert into public.group_students (group_id, student_id, joined_at, discount_percent)
    values (
      g[grp[i]], sid,
      case when i in (6, 13, 26) then date '2026-10-15' when i in (7, 20) then date '2026-11-11' else (select start_date from public.groups where id = g[grp[i]]) end,
      case when i in (2, 15) then 10 when i = 22 then 20 else 0 end
    );
  end loop;

  -- Ikki guruhda o'qiydiganlar: ingliz tili A1 + matematika
  insert into public.group_students (group_id, student_id, joined_at) values (g[3], s[3], '2026-09-01'), (g[5], s[9], '2026-09-05');

  -- Oktabrda ketgan o'quvchi guruhdan chiqadi (holati hisoblardan keyin o'zgartiriladi)
  update public.group_students set left_at = '2026-10-20' where student_id = s[12];

  -- Darslar va davomat: guruh boshlanishidan kechagacha
  for i in 1..5 loop
    for d in select gs::date from generate_series(date '2026-09-01', public.today_tashkent() - 1, interval '1 day') gs loop
      continue when not (extract(isodow from d)::int = any ((select weekdays from public.groups where id = g[i])::int[]));
      continue when d < (select start_date from public.groups where id = g[i]);
      insert into public.lessons (group_id, date, status) values (g[i], d, case when d = '2026-10-01' and i = 3 then 'cancelled' else 'held' end) returning id into lid;
      continue when d = '2026-10-01' and i = 3;
      insert into public.attendance (lesson_id, student_id, status, marked_by, marked_at)
      select lid, gs.student_id,
        case
          when rnd < 0.84 then 'present'
          when rnd < 0.91 then 'late'
          when rnd < 0.97 then 'absent'
          else 'excused'
        end,
        (select teacher_id from public.groups where id = g[i]),
        (d + time '20:00') at time zone 'Asia/Tashkent'
      from (
        select gs.student_id, random() as rnd
        from public.group_students gs
        where gs.group_id = g[i] and gs.joined_at <= d and (gs.left_at is null or gs.left_at > d)
          and not (gs.student_id = s[25] and d >= '2026-11-01')
      ) gs;
    end loop;
  end loop;

  -- Ketma-ket dars qoldirganlar (bosh sahifadagi ogohlantirish uchun)
  update public.attendance a set status = 'absent'
  where a.student_id in (s[4], s[17])
    and a.lesson_id in (
      select l.id from public.lessons l
      where l.group_id = (select group_id from public.group_students where student_id = a.student_id order by joined_at limit 1)
      order by l.date desc limit 4
    );

  -- Oylik hisoblar
  perform public.generate_monthly_charges('2026-09-01');
  perform public.generate_monthly_charges('2026-10-01');
  perform public.generate_monthly_charges('2026-11-01');
  -- Ketgan o'quvchi uchun noyabr hisobi yo'q, to'xtatgan uchun noyabr hisobini olib tashlaymiz
  delete from public.monthly_charges where student_id = s[25] and month = '2026-11-01';
  update public.students set status = 'left', left_at = '2026-10-20', left_reason = 'Boshqa shaharga ko''chib ketdi' where id = s[12];
  update public.students set status = 'paused', note = 'DEMO · kasallik sababli to''xtatgan' where id = s[25];

  -- To'lovlar
  for i in 1..32 loop
    cat := case
      when i in (5, 11, 18, 24) then 'debtor2'   -- 2 oy to'lamagan
      when i in (8, 16, 29) then 'partial'       -- noyabrni qisman to'lagan
      when i in (1, 21, 27) then 'nov_unpaid'    -- noyabrni hali to'lamagan
      when i = 10 then 'prepaid'                 -- oldindan to'lagan
      else 'good'
    end;
    for m in select unnest(array[date '2026-09-01', date '2026-10-01', date '2026-11-01']) loop
      select coalesce(sum(amount), 0) into owed from public.monthly_charges where student_id = s[i] and month = m;
      continue when owed = 0;
      continue when cat = 'debtor2' and m >= '2026-10-01';
      continue when cat = 'nov_unpaid' and m = '2026-11-01';
      if cat = 'partial' and m = '2026-11-01' then owed := (owed / 2 / 1000) * 1000; end if;
      if cat = 'prepaid' and m = '2026-11-01' then owed := owed * 2; end if;
      insert into public.payments (student_id, amount, paid_at, method, note, created_by)
      values (
        s[i], owed, m + (2 + (i * 3) % 9),
        case when i % 3 = 0 then 'card' else 'cash' end,
        case when cat = 'prepaid' and m = '2026-11-01' then 'Noyabr va dekabr uchun' else null end,
        (select id from public.profiles where username = 'admin')
      );
    end loop;
  end loop;

  -- Bitta noto'g'ri kiritilib, bekor qilingan to'lov namunasi
  insert into public.payments (student_id, amount, paid_at, method, is_cancelled, cancel_reason, created_by)
  values (s[14], 450000, '2026-11-12', 'cash', true, 'Boshqa o''quvchiga yozilib qolgan', (select id from public.profiles where username = 'admin'));

  update public.settings set center_name = 'Bilim Plus o''quv markazi' where id = 1;
end $$;

-- Demo yuklash paytidagi audit yozuvlari kerak emas
delete from public.audit_log;
