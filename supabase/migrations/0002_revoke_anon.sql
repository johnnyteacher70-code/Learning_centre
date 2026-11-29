-- Yordamchi funksiyalarni anonim foydalanuvchilardan yopish
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_group_teacher(uuid) from public, anon;
revoke execute on function public.teaches_student(uuid) from public, anon;
revoke execute on function public.write_audit() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_group_teacher(uuid) to authenticated;
grant execute on function public.teaches_student(uuid) to authenticated;
