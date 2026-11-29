# O'quv markaz platformasi — 1, 2 va 3-bosqich (kabinet)

Guruhlar, o'quvchilar, davomat va qarzdorlikni yuritish uchun veb-platforma.
Texnik topshiriq: https://claude.ai/artifact/4PnTEqoYDHcGxWFuQXJeBh

## Ishga tushirish

```powershell
cd web
npm install
npm run dev
```

Brauzerda http://localhost:3000 ni oching. Birinchi admin login va paroli `ADMIN_LOGIN.local.md` faylida (git'ga qo'shilmaydi).
Birinchi kirishdan keyin **Sozlamalar → Mening parolim** bo'limida parolni o'zgartiring.

## Tuzilma

| Qism | Joyi |
| --- | --- |
| Baza sxemasi, RLS, funksiyalar | `supabase/migrations/` |
| Sahifalar | `src/app/(app)/` — bosh sahifa, davomat, guruhlar, o'quvchilar, qarzdorlik, sozlamalar |
| Kirish | `src/app/login/`, sessiya `src/proxy.ts` |
| Umumiy komponentlar | `src/components/` |

## Qanday ishlaydi

- **Rollar:** Admin hammasini ko'radi. O'qituvchi faqat o'z guruhlarini ko'radi, qarzdorlikka kira olmaydi. Bu bazada (RLS) ham tekshiriladi.
- **Davomat:** o'qituvchi dars kunidan keyin 48 soat ichida tuzata oladi, keyin faqat admin.
- **Oylik hisob:** har kuni 00:05 (Toshkent) da yetishmayotgan hisoblar avtomatik yaratiladi (`pg_cron`). Oy o'rtasida qo'shilgan o'quvchiga qolgan darslar soniga mutanosib summa yoziladi (1000 so'mgacha yaxlitlanadi).
- **Qarz** = yozilgan hisoblar − to'lovlar. To'lov avval eng eski oyni yopadi. Bekor qilingan to'lov o'chirilmaydi.
- **Tarix:** davomat, to'lov va hisobdagi har bir o'zgarish `audit_log` jadvaliga yoziladi.

## 2-bosqich

- **Vazifalar** (`/homework`): vazifa berish (fayl 10 MB gacha, Supabase Storage `homework` bucket), har bir o'quvchiga «bajardi / qisman / bajarmadi», ball, «kech topshirdi», izoh.
- **Hisobotlar** (`/reports`): davomat, vazifalar, qarzdorlik (faqat admin); sana oralig'i va guruh bo'yicha; Excel'ga yuklab olish (`/reports/export`).
- **Excel import** (`/students/import`): shablon → tekshirish → tasdiqlab yuklash.
- **Bayram kunlari** (Sozlamalar): davomat va mutanosib hisobda e'tiborga olinadi.
- Demo vazifalar: `supabase/seed_demo_homework.sql`.

## 3-bosqich: o'quvchi / ota-ona kabineti

- Admin o'quvchi kartasida «+ Kabinet» orqali login va parol beradi.
- Kirish: login yoki ota-ona telefoni. Kabinet `/me`: asosiy, vazifalar (fayllar, ballar), davomat, to'lovlar, parol.
- Faqat o'qish; RLS faqat o'z ma'lumotini beradi (`my_student_id()`).
- Telegram xabarnomalari hali yo'q (bot tokeni va internetdagi manzil kerak).

## QA tuzatishlari (migratsiya 0005)

- Oylik hisob a'zolik o'zgarganda (chiqish, o'tkazish, narx) bazada avtomatik qayta hisoblanadi.
- 1000 qatordan katta so'rovlar `fetchAll` bilan bo'laklab o'qiladi.
- Darsni bekor qilish, logo, telefon bilan kirish, «O'zgarishlar tarixi» sahifasi.

## Supabase

Loyiha: `edu-platform` (eu-central-1). Ulanish ma'lumotlari `.env.local` da.
