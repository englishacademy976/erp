# EAM ERP

Монголын Англи Хэлний Академи (The English Academy of Mongolia)-д зориулсан сургалтын албаны ERP. Суралцагчийн бүртгэл,
анги, хуваарь, ирц, багшийн ажлын цаг ба цалин, сургалтын төлбөр, авлага, зардал, элсэлт, шалгалтын оноог нэг дор хөтөлж,
тоо мэдээг график, тайлангаар харуулна.

## Боломжууд

| Хэсэг        | Юу хийдэг                                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| Хянах самбар | Өнөөдрийн хичээлүүд танхим, цагаар (одоогийн цагийн шугамтай), орлого/зардал, ирц, элсэлт, IELTS mock, авлага     |
| Хуваарь      | 7 хоногийн хуанли, багш болон танхимаар шүүх, өнгө нь багшийг заана                                               |
| Ангиуд       | Анги нээхэд хичээлийн хуанли автоматаар үүснэ; дүүргэлт, ирц, авлага; багш/танхим солиход ирээдүйн хичээл шилжинэ |
| Ирц          | Хичээл бүрийн ирц (ирсэн, хоцорсон, тасалсан, чөлөөтэй), сэдэв, орлон багш                                        |
| Суралцагчид  | Хайлт, шүүлт, элсүүлэх, хөнгөлөлт, ангиар ирц ба үлдэгдэл, шалгалтын онооны өсөлтийн график                       |
| Багш нар     | Долоо хоногийн ажиллах цагийн хуваарь, сар бүрийн заасан ба нэмэлт цаг, цагийн хөлсөөр цалингийн тооцоо           |
| Санхүү       | Төлбөр бүртгэх (QPay, данс, карт, бэлэн), баримтын дугаар, авлагын жагсаалт, зардал, сарын тайлан                 |
| Элсэлт       | Сонирхогчдыг шинэ → холбогдсон → түвшин тогтоох → туршилтын хичээл → элссэн хүртэл дагах, суралцагч болгох        |
| Хөтөлбөрүүд  | General English (A1–C1), IELTS, TOEFL iBT, SAT, GRE/GMAT, Kids, Speaking Club; үнэ, хичээлийн тоо                 |
| Тохиргоо     | Ажилтны эрх, салбар, анги танхим                                                                                  |

### Эрх ба хэсгүүд

Нэг нэвтрэх хуудас. Систем хэрэглэгчийн эрхийг таньж өөрийнх нь самбар руу оруулна; өөр хэсгийн хаягийг гараар бичсэн ч
нэвтрүүлэхгүй, өөрийн самбар руу нь буцаана.

| #   | Хэсэг              | Эрх                | Нүүр хуудас | Юу хийдэг                                                                            |
| --- | ------------------ | ------------------ | ----------- | ------------------------------------------------------------------------------------ |
| 1   | Инженер            | `engineer`         | `/system`   | Алдаа, аудит, хэрэглэгчид, өгөгдлийн сангийн эрүүл мэнд. Бизнесийн өгөгдөл харахгүй  |
| 2   | Захирал            | `director`         | `/director` | Академийн бүх гол тоо нэг дэлгэцэнд; админы бүх эрхтэй                               |
| 3   | Сургалтын алба     | `admin`, `manager` | `/office`   | Суралцагч, анги, хуваарь, багш, элсэлт, төлбөр, зардал; admin ажилтны эрх, салбар    |
| 4   | Мэдээллийн ажилтан | `info`             | `/info`     | Хүлээн авах, элсэлт: хүсэлт, суралцагч бүртгэх, хуваарь, анги. Мөнгө, цалин харахгүй |
| 5   | Багш               | `teacher`          | `/teacher`  | Өөрийн ангиуд, гэрийн даалгавар өгөх ба шалгах, цээжилсэн үг, XP, ирц, өөрийн цаг    |
| 6   | Суралцагч          | `student`          | портал      | Өөрийн хуваарь, ирц, дүн, XP (`apps/suragch`). Төлбөр харахгүй                       |

Эрхийг Postgres-ийн row-level security (RLS) хамгаална, UI зөвхөн нуудаг. Хавтасны бүтэц: `CLAUDE.md`-ийн
"Roles and where they live" хэсэг.

## Технологи

- **Monorepo**: pnpm workspaces + Turborepo
- `apps/dotood` (дотоод): ажилтнуудын програм (захирал, инженер, сургалтын алба, мэдээллийн ажилтан, багш).
  Next.js 16.4 (App Router, Cache Components, Partial Prefetching, React Compiler), React 19, TypeScript, Tailwind CSS 4, Recharts
- `apps/suragch` (сурагч): сурагчийн портал (өдрийн 50 үг, даалгавар, хуваарь, ахиц, хүсэлт)
- `packages/db`: Supabase-ийн `Database` төрөл, монгол шошго, мөнгө/огнооны формат (Asia/Ulaanbaatar)
- `packages/ui`: Button, Field, Panel, Table, Badge гэх мэт нийтлэг UI
- `supabase/migrations`: schema, RLS, тайлангийн функцууд; `supabase/seed.sql`: демо өгөгдөл
- Supabase Auth (имэйл + нууц үг), Vercel дээр байршуулна

## Эхлүүлэх

1. Supabase дээр [Personal access token](https://supabase.com/dashboard/account/tokens) үүсгэнэ. Аюулгүй байлгахын тулд
   зөвхөн энэ төсөлд хамаарах (scoped) токен үүсгэж, Database (Read and write), API keys ба API key secrets (Read only),
   Auth config (Read and write) эрх өгнө.
2. `apps/dotood/.env.local` файлд гурван мөр байхад хангалттай:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_ACCESS_TOKEN=sbp_...
   ```

3. Дараа нь:

   ```bash
   pnpm install
   pnpm supabase:setup   # хүснэгт, демо өгөгдөл, демо хэрэглэгч, төрлүүд, Auth тохиргоо
   pnpm dotood           # ажилтнуудын програм: http://localhost:3200
   pnpm suragch          # сурагчийн портал:   http://localhost:3000
   ```

`pnpm supabase:setup` нь secret key-г өөрөө татаж `.env.local`-д бичээд, migration-уудыг ажиллуулж, демо өгөгдөл ачаалж,
эрх бүрээр нэг демо хэрэглэгч үүсгэж, нийтэд нээлттэй бүртгүүлэхийг унтраана. Дахин ажиллуулахад аюулгүй (хийгдсэн алхмыг алгасна).
Токен ашиглахгүй бол оронд нь `DATABASE_URL` (Supabase → Connect → Session pooler) өгч болно.

Демо хэрэглэгчид: `director@example.com`, `admin@example.com`, `manager@example.com`, `info@example.com`, `teacher@example.com`,
порталд `student@example.com`. Нууц үг нь `apps/dotood/.env.local` доторх `SEED_PASSWORD`. Бодит хүмүүс ашиглаж эхлэхээс өмнө
`pnpm db:demo-logins off`-оор хаана.

| Хувьсагч                               | Хаанаас                                                    | Vercel дээр |
| -------------------------------------- | ---------------------------------------------------------- | ----------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase → Project Settings → API                          | Тийм        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys (`sb_publishable_`) | Тийм        |
| `SUPABASE_SECRET_KEY`                  | `pnpm supabase:setup` бөглөнө (`sb_secret_`)               | Тийм        |
| `SUPABASE_ACCESS_TOKEN`                | supabase.com/dashboard/account/tokens                      | Үгүй        |

## Командууд

| Команд                | Тайлбар                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| `pnpm dotood`         | Ажилтнуудын програм, http://localhost:3200                               |
| `pnpm suragch`        | Сурагчийн портал, http://localhost:3000                                  |
| `pnpm dev`            | Хоёр програмыг зэрэг асаана                                              |
| `pnpm build`          | Production build                                                         |
| `pnpm lint`           | ESLint                                                                   |
| `pnpm format`         | Prettier (мөрийн урт 160)                                                |
| `pnpm lint:lines`     | 160 тэмдэгтээс урт мөр байвал алдаа өгнө (CI-д бас ажиллана)             |
| `pnpm supabase:setup` | Supabase төслийг анх удаа бүрэн тохируулна                               |
| `pnpm db:check`       | Migration + seed + RLS шалгалтыг Supabase-гүйгээр PGlite дээр ажиллуулна |
| `pnpm db:push`        | Шинэ migration-уудыг Supabase руу                                        |
| `pnpm db:types`       | `packages/db/src/database.types.ts`-г шинэчилнэ                          |
| `pnpm db:seed`        | Демо өгөгдөл ба демо хэрэглэгчид                                         |

## Vercel

1. Vercel дээр GitHub repo-гоо импортлоод **Root Directory**-г `apps/dotood` болгоно
   (сурагчийн порталд тусдаа төсөл, `apps/suragch`). Turborepo, pnpm-ийг өөрөө танина.
2. Environment Variables-д `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`-г нэмнэ.
   `ENABLE_EXPERIMENTAL_COREPACK=1` нэмбэл `package.json`-д заасан pnpm 12-оор суулгана.
3. Сурагчийн сайтын домэйныг `NEXT_PUBLIC_PORTAL_URL` болгон `.env.local`-д нэмээд `pnpm supabase:setup`-г дахин ажиллуулбал
   Auth-ийн Site URL тохирно.
4. Нууц үг сэргээх имэйл ашиглах бол Supabase-д өөрийн SMTP тохируулж, загварын холбоосыг
   `https://<ажилтны сайт>/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` хэлбэрт оруулна.

## Цаашдын санаа

- QPay нэхэмжлэл үүсгэж, төлөгдмөгц автоматаар бүртгэх (webhook)
- Ирц тасалсан, төлбөр хоцорсон үед SMS/Viber мэдэгдэл
- Үндэсний англи хэлний аварга шалгаруулах тэмцээний бүртгэл, оноо
- Багш нарын хичээлийн чанарын үнэлгээ, суралцагчийн санал асуулга
- Сар бүрийн цалингийн хуудсыг PDF/Excel-ээр гаргах
