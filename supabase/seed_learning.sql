-- Demo data for the portal's learning tools: homework for every running class and the students' hand-ins and marks.
-- scripts/lib/tasks.mjs runs it right after seed.sql on a fresh database. On a demo database created before these
-- tools, run it once by hand. It does nothing if any homework exists, so it can never add demo rows to real ones.
do $$
begin
  if exists (select 1 from public.homework) then
    raise notice 'Homework exists; learning demo data skipped';
    return;
  end if;
  perform set_config('eam.audit', 'off', true);
  perform setseed(0.7);

  -- The starter deck for the courses created by seed.sql (the migration only reaches courses that existed before it).
  update public.courses
  set vocab_deck_id = (select d.id from public.vocab_decks d order by d.created_at limit 1)
  where program in ('ielts', 'general') and vocab_deck_id is null;

  create temp table seed_homework (program public.program_type, n integer, title text, skill public.homework_skill, instructions text, max_score numeric)
    on commit drop;
  insert into seed_homework values
    ('ielts', 1, 'Writing Task 1: шугаман график', 'writing',
     'Cambridge IELTS 17, Test 2-ын Task 1-ийг 20 минутад бичнэ. 150-аас доошгүй үг. Overview догол мөрийг заавал оруул.', 9),
    ('ielts', 2, 'Reading: True / False / Not Given', 'reading',
     'Хавсралт файлын 2 текстийг уншаад 26 асуултад хариул. Хариугаа "1 T, 2 F, 3 NG" хэлбэрээр бич.', 26),
    ('ielts', 3, 'Speaking Part 2: дуу бичлэг', 'speaking',
     '"Describe a book you enjoyed reading" cue card-ын дагуу 2 минут ярьж бичлэг хий. Google Drive холбоосоо илгээ.', 9),
    ('ielts', 4, 'Writing Task 2: opinion essay', 'writing',
     '"Some people think that university education should be free. To what extent do you agree?" 250-аас доошгүй үг, 40 минут.', 9),
    ('ielts', 5, 'Listening: Section 3 дасгал', 'listening',
     'Cambridge IELTS 18, Test 1, Section 3-ыг 2 удаа сонсож хариул. Буруу хариулсан асуултынхаа transcript-ийг тэмдэглэ.', 10),
    ('general', 1, 'Past tenses: дасгал 1–4', 'grammar',
     'Ажлын дэвтрийн 24–25-р хуудасны 1–4 дасгалыг хийнэ.', 20),
    ('general', 2, 'Informal email бичих', 'writing',
     'Найздаа амралтаа хэрхэн өнгөрүүлснээ 120–150 үгээр бич.', 10),
    ('general', 3, 'Travel vocabulary', 'vocabulary',
     'Хичээлийн 30 үгээр 10 өгүүлбэр зохиож бич.', 10),
    ('general', 4, 'Listening: podcast', 'listening',
     'BBC Learning English "6 Minute English" нэг дугаарыг сонсоод 5 гол санааг бич.', 10),
    ('general', 5, 'Speaking: өөрийгөө танилцуулах', 'speaking',
     '1 минутын бичлэгт өөрийгөө танилцуулж, холбоосоо илгээ.', 10),
    ('toefl', 1, 'Integrated writing', 'writing', 'Practice set 3-ын integrated task-ийг 20 минутад бич.', 30),
    ('toefl', 2, 'Academic discussion', 'writing', 'Хэлэлцүүлгийн асуултад 100-аас доошгүй үгээр хариул.', 30),
    ('toefl', 3, 'Reading: inference', 'reading', 'Practice set 4-ын 10 асуултад хариул.', 10),
    ('toefl', 4, 'Lecture notes', 'listening', 'Лекцийг сонсоод тэмдэглэлээ зургаар илгээ.', 10),
    ('toefl', 5, 'Independent speaking', 'speaking', '45 секундын хариултаа бичиж илгээ.', 4),
    ('sat', 1, 'Linear equations', 'other', 'Bluebook-ийн 20 бодлогыг бод.', 20),
    ('sat', 2, 'Craft and structure', 'reading', '15 асуултад хариул.', 15),
    ('sat', 3, 'Data analysis', 'other', '12 бодлого бод.', 12),
    ('sat', 4, 'Standard English conventions', 'grammar', '20 асуултад хариул.', 20),
    ('sat', 5, 'Practice module', 'other', 'Нэг модулийг хугацаатай бод.', 27),
    ('speaking', 1, 'Debate: technology', 'speaking', 'Талын байр сууриа 3 аргументаар бэлтгэ.', null),
    ('speaking', 2, 'Small talk phrases', 'vocabulary', '15 хэллэг цээжилж өгүүлбэр зохио.', null),
    ('speaking', 3, 'Movie review', 'speaking', 'Дуртай киноныхоо тухай 2 минут ярьж бичлэг хий.', null),
    ('speaking', 4, 'Job interview', 'speaking', 'Ярилцлагын 5 асуултад хариулт бэлтгэ.', null),
    ('speaking', 5, 'Travel story', 'speaking', 'Аяллын түүхээ 2 минут ярь.', null),
    ('gre_gmat', 1, 'Quant: arithmetic', 'other', '20 бодлого бод.', 20),
    ('gre_gmat', 2, 'Text completion', 'vocabulary', '15 асуултад хариул.', 15),
    ('gre_gmat', 3, 'Issue essay', 'writing', '30 минутад эссэ бич.', 6),
    ('gre_gmat', 4, 'Data insights', 'other', '12 асуултад хариул.', 12),
    ('gre_gmat', 5, 'Verbal practice', 'reading', '20 асуултад хариул.', 20),
    ('kids', 1, 'Colours worksheet', 'vocabulary', 'Зургийг будаж өнгөний нэрийг бич.', 10),
    ('kids', 2, 'My family', 'speaking', 'Гэр бүлийнхээ тухай 5 өгүүлбэр хэл.', 10),
    ('kids', 3, 'Phonics', 'reading', '10 үгийг чангаар унш.', 10),
    ('kids', 4, 'Animals song', 'listening', 'Дууг сурч ирээрэй.', 10),
    ('kids', 5, 'Story time', 'reading', 'Номын 3 хуудсыг унш.', 10);

  -- Five per running class: three already due (10, 7 and 4 days ago) and two coming up (in 1 and 4 days), at 23:00.
  insert into public.homework (group_id, title, instructions, skill, due_at, max_score, created_by)
  select g.id, sh.title, sh.instructions, sh.skill,
         ((current_date + (array[-10, -7, -4, 1, 4])[sh.n])::timestamp + time '23:00') at time zone 'Asia/Ulaanbaatar',
         sh.max_score, t.profile_id
  from public.groups g
  join public.courses c on c.id = g.course_id
  join seed_homework sh on sh.program = c.program
  left join public.teachers t on t.id = g.teacher_id
  where g.status = 'active' and g.start_date <= current_date - 10;

  -- Most students hand in what is due, a quarter already hand in what is coming; most past hand-ins are marked.
  insert into public.homework_submissions (homework_id, student_id, answer, link_url, status, submitted_at, score, feedback, reviewed_at)
  select h.id, e.student_id,
         case when h.skill = 'speaking' then null
              when h.skill = 'writing' then 'In the modern world, education plays a key role in the development of every country. '
                || 'In this essay I will discuss both views and give my own opinion.'
              else '1 B  2 C  3 A  4 D  5 B  6 C  7 A  8 B  9 D  10 C' end,
         case when h.skill = 'speaking' then 'https://drive.google.com/file/d/demo-recording/view' end,
         case when h.due_at < now() - interval '2 days' and x.marked then 'reviewed' else 'submitted' end::public.submission_status,
         least(now(), h.due_at - make_interval(hours => (x.r2 * 60)::integer) + case when x.late then interval '30 hours' else interval '0' end),
         case when h.due_at < now() - interval '2 days' and x.marked and h.max_score is not null
              then case when h.max_score = 9 then round((5 + x.r3 * 2.5) * 2) / 2 else round(h.max_score * (0.55 + x.r3 * 0.45)) end end,
         case when h.due_at < now() - interval '2 days' and x.marked
              then (array['Сайн байна! Дараагийн удаа жишээгээ илүү тодорхой бичээрэй.',
                          'Бүтэц нь цэгцтэй. Grammar-ын жижиг алдаануудаа анхаараарай.',
                          'Маш сайн ахиц гарлаа. Үргэлжлүүлээрэй!',
                          'Overview дутуу байна. Гол чиг хандлагуудыг эхэнд нь нэгтгэж бичээрэй.',
                          'Цаг баримталж, бүх асуултад хариулсан нь сайн байна.'])[1 + floor(x.r4 * 5)::integer] end,
         case when h.due_at < now() - interval '2 days' and x.marked then h.due_at + interval '1 day' end
  from public.homework h
  join public.enrollments e on e.group_id = h.group_id and e.status = 'active'
  -- The dice are rolled per (homework, student) row: a lateral subquery that names an outer column is re-run for each
  -- row, while an uncorrelated one runs once and gives every student the same roll.
  cross join lateral (
    select random() as r, random() as r2, random() as r3, random() as r4, random() < 0.12 as late, random() < 0.85 as marked
    where e.student_id is not null and h.id is not null
  ) x
  where (h.due_at < now() and x.r < 0.85) or (h.due_at >= now() and x.r < 0.25);

  -- On-time hand-ins earn their XP, as portal_submit_homework() would have given it.
  insert into public.xp_events (student_id, source, ref_id, points, created_at)
  select s.student_id, 'homework_submitted', s.homework_id::text, 10, s.submitted_at
  from public.homework_submissions s join public.homework h on h.id = s.homework_id
  where s.submitted_at <= h.due_at
  on conflict do nothing;
end;
$$;
