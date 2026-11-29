-- DEMO ma'lumotlarni o'chirish. Faqat izohida "DEMO" bo'lgan o'quvchilar, demo guruhlar va demo o'qituvchilar o'chiriladi.
delete from public.students where note like 'DEMO%';
delete from public.groups where teacher_id in (select id from public.profiles where username in ('dilnoza', 'jasur', 'malika'));
delete from auth.users where email in ('dilnoza@edu.local', 'jasur@edu.local', 'malika@edu.local');
update public.settings set center_name = 'O''quv markaz' where id = 1 and center_name = 'Bilim Plus o''quv markazi';
