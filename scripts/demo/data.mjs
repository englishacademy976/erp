// An invented academy for `npm run demo`: fourteen months of classes, students, lessons, money and homework up to the day it starts.
// It has the real academy's programme and none of its people. Everything comes from one seeded dice, so each start gives the same academy.
import { addDays, addMonths, isoWeekday, startOfMonth, ubToday } from "../../packages/db/src/format.ts";

let state = 20261204;
/** The next number from 0 to 1 (mulberry32). */
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const chance = (p) => random() < p;
const between = (low, high) => low + random() * (high - low);
const whole = (low, high) => Math.floor(between(low, high + 1));
const pick = (list) => list[Math.floor(random() * list.length)];
const half = (n) => Math.round(n * 2) / 2;
const uuid = () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(random() * 16).toString(16));
const phone = () => `${pick(["99", "95", "91", "94", "88", "80"])}${String(whole(0, 999999)).padStart(6, "0")}`;

const FATHERS = ["Батболд", "Ганбаатар", "Дорж", "Энхбаяр", "Мөнхбат", "Пүрэвсүрэн", "Цэрэндорж", "Баатар", "Очирбат", "Лхагвасүрэн", "Нямдорж", "Сүхбат"];
FATHERS.push("Болд", "Отгонбаяр", "Чулуунбаатар", "Амарсайхан", "Эрдэнэбат", "Гантулга", "Жаргалсайхан", "Даваадорж", "Түмэнжаргал", "Золбоо");
const GIRLS = ["Анужин", "Номин", "Хулан", "Энхжин", "Гэрэлмаа", "Ариунаа", "Хонгорзул", "Мишээл", "Тэргэл", "Солонго", "Уянга", "Марал", "Сарнай", "Нандин"];
GIRLS.push("Есүй", "Цэлмэг", "Оюундарь", "Төгсжаргал", "Янжинлхам", "Дөлгөөн", "Бүжин", "Мөнхзул", "Сэлэнгэ", "Ивээл");
const BOYS = ["Төгөлдөр", "Билгүүн", "Тэмүүжин", "Ананд", "Санчир", "Эрхэс", "Дөлгөөн", "Батзориг", "Хүслэн", "Мөнх-Оргил", "Очир", "Амартүвшин", "Тэнгис"];
BOYS.push("Жавхлан", "Учрал", "Энхболд", "Сүлд", "Баярсайхан", "Гантөмөр", "Итгэл", "Мөнхсайхан", "Цогт");

// Days back from today to a class's first day; a minus is still to come. The slot is its days and hours.
const PROGRAMME = [425, 398, 365, 332, 300, 268, 236, 205, 168, 142, 112, 86, 61, 40, 19, 5, -10, -24];
const ALONE = [
  ["GR", 190],
  ["GR", 24],
  ["AR", 130],
  ["AR", 30],
  ["IE", 215],
  ["IE", 52],
];
const HOURS = ["09:00", "11:00", "14:00", "16:00", "18:30"];
const SLOTS = [
  [1, 3, 5],
  [2, 4, 6],
].flatMap((weekdays) =>
  HOURS.map((start) => ({ weekdays, start, end: `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:${start === "18:30" ? "60" : "30"}` })),
);
for (const slot of SLOTS) if (slot.end.endsWith(":60")) slot.end = "20:00";

const GRAMMAR = { name: "Grammar", months: 1.5 };
const ACADEMIC = { name: "Academic reading", months: 1.5 };
const IELTS = { name: "IELTS", months: 3 };
const COURSES = [
  ["PRO", "6 сарын хөтөлбөр", "ielts", "b1", 78, 3_300_000, [GRAMMAR, ACADEMIC, IELTS], "Grammar-аас эхлээд IELTS хүртэл, зургаан сар."],
  ["GR", "Grammar", "general", "a2", 20, 900_000, [GRAMMAR], "Дүрмийн суурь, сар хагас."],
  ["AR", "Academic reading", "ielts", "b1", 20, 950_000, [ACADEMIC], "Академик текст унших, сар хагас."],
  ["IE", "IELTS", "ielts", "b2", 39, 1_850_000, [IELTS], "Дөрвөн чадвараар шалгалтад бэлтгэх, гурван сар."],
];

const TEACHERS = [
  ["Н. Саруул", "#2563eb", 45000, "full_time"],
  ["Г. Ариунболд", "#db2777", 42000, "full_time"],
  ["Б. Номундарь", "#d97706", 40000, "full_time"],
  ["Э. Тэнүүн", "#059669", 38000, "part_time"],
  ["О. Цэнгэл", "#7c3aed", 38000, "part_time"],
  ["Х. Мөнхтуяа", "#0891b2", 35000, "part_time"],
];

const TOPICS = {
  Grammar: ["Present tenses", "Past tenses", "Articles", "Relative clauses", "Conditionals", "Passive voice", "Modal verbs", "Linking words"],
  "Academic reading": ["Skimming", "Scanning", "Paragraph headings", "True, False, Not Given", "Summary completion", "Academic Word List", "Paraphrasing"],
  IELTS: ["Writing Task 1", "Writing Task 2", "Listening Section 3", "Speaking Part 2", "Reading Passage 3", "Mock шалгалтын шинжилгээ", "Speaking Part 3"],
};
const HOMEWORK = {
  Grammar: [
    ["Past tenses: дасгал 1–4", "grammar", "Ажлын дэвтрийн 24–25-р хуудасны 1–4 дасгалыг хийнэ.", 20],
    ["Conditionals: 15 өгүүлбэр", "grammar", "Гурван төрлийн нөхцөл өгүүлбэр тус бүрээр таван жишээ зохио.", 15],
    ["Найздаа имэйл бичих", "writing", "Амралтаа хэрхэн өнгөрүүлснээ 120–150 үгээр бич.", 10],
    ["Өөрийгөө танилцуулах", "speaking", "Нэг минутын бичлэгт өөрийгөө танилцуулж, холбоосоо илгээ.", 10],
    ["Articles: a, an, the", "grammar", "Хавсралтын 30 өгүүлбэрт зөв артикль тавь.", 30],
  ],
  "Academic reading": [
    ["Reading: True / False / Not Given", "reading", 'Хоёр текстийг уншаад 26 асуултад хариул. Хариугаа "1 T, 2 F, 3 NG" хэлбэрээр бич.', 26],
    ["Paragraph headings", "reading", "Cambridge IELTS 17, Test 1, Passage 2. Гарчиг бүрийг яагаад сонгосноо нэг өгүүлбэрээр тайлбарла.", 13],
    ["Academic Word List: 30 үг", "vocabulary", "Хичээлийн 30 үгээр 10 өгүүлбэр зохиож бич.", 10],
    ["Нийтлэлийн хураангуй", "writing", "Хавсралтын нийтлэлийг 120 үгээр хураангуйл.", 10],
    ["Summary completion", "reading", "Passage 3-ын 8 асуултад хариул.", 8],
  ],
  IELTS: [
    ["Writing Task 1: шугаман график", "writing", "Task 1-ийг 20 минутад, 150-аас доошгүй үгээр бич. Overview догол мөрийг заавал оруул.", 9],
    ["Writing Task 2: opinion essay", "writing", '"University education should be free. To what extent do you agree?" 250-аас доошгүй үг, 40 минут.', 9],
    ["Speaking Part 2: дуу бичлэг", "speaking", '"Describe a book you enjoyed reading" сэдвээр 2 минут ярьж бичлэг хий. Холбоосоо илгээ.', 9],
    ["Listening: Section 3", "listening", "Cambridge IELTS 18, Test 1, Section 3-ыг хоёр удаа сонсож хариул.", 10],
    ["Reading: бүтэн тест", "reading", "60 минутад 40 асуултад хариул. Хугацаагаа тэмдэглэ.", 40],
  ],
};
// What students hand in, by the task's title. Any other task gets a list of answers to its questions.
const ANSWERS = {
  "Writing Task 1: шугаман график": [
    "The line graph compares how many people used three types of transport between 1990 and 2020. Overall, car use rose steadily, while the number " +
      "of bus passengers fell. In 1990, around 40% of people travelled by bus, but this figure dropped to 22% by the end of the period.",
    "The graph shows changes in transport over thirty years. It is clear that cars became the most popular choice and trains stayed almost the same. " +
      "The biggest change happened after 2005, when the number of car users increased sharply from 35% to 52%.",
    "This line graph gives information about bus, car and train passengers. Buses were the most common in 1990. However, cars overtook them in 1998 " +
      "and continued to grow until 2020. Train use remained stable at about 18%.",
  ],
  "Writing Task 2: opinion essay": [
    "Some people believe that universities should be free for everyone, while others think students ought to pay for their own studies. In my opinion, " +
      "free education helps talented young people from poor families, and the whole country benefits from having more skilled workers.",
    "I partly agree that higher education should be free. On the one hand, high fees stop many students from applying. On the other hand, governments " +
      "have limited money, and schools and hospitals need it more. A fair solution is to offer loans and scholarships.",
    "It is often argued that a university degree should cost nothing. I disagree with this idea for two reasons. Firstly, people value what they pay " +
      "for. Secondly, taxes would have to rise, which is unfair to those who never go to university.",
    "Education is a right, not a product. For this reason, I strongly support free universities. Countries such as Norway and Germany show that this " +
      "system can work well, because graduates later pay higher taxes and return the money to society.",
  ],
  "Найздаа имэйл бичих": [
    "Hi Anu! How are you? I spent my holiday in Khuvsgul with my family. We rode horses and swam in the lake, but the water was very cold! I took a " +
      "lot of photos and I will show you next week. What did you do? Write soon!",
    "Dear Tom, I had a great summer. I visited my grandparents in the countryside and helped them with the sheep. In the evenings we played cards and " +
      "told stories. I missed the internet a little, but I read three books. See you at school!",
    "Hello Saraa! My holiday was short but fun. I stayed in the city and went to the cinema twice. I also started learning the guitar. It was difficult " +
      "at first, but now I can play two songs. Do you want to come and listen on Saturday?",
  ],
  "Нийтлэлийн хураангуй": [
    "The article explains why people sleep less than they did fifty years ago. The main reasons are screens, long working hours and noise. The writer " +
      "suggests going to bed at the same time every day and keeping phones out of the bedroom.",
    "According to the text, modern people lose about one hour of sleep every night. This affects memory and health. Scientists recommend a dark, quiet " +
      "room and no coffee after lunch.",
    "The writer argues that sleep is as important as food and exercise. Research with 2,000 adults showed that people who slept well made fewer mistakes " +
      "at work. Companies should therefore let employees start later.",
  ],
  "Academic Word List: 30 үг": [
    "1. Researchers analysed the data carefully.\n2. We need a new approach to this problem.\n3. The method is consistent.",
    "1. The economy benefits from tourism.\n2. This concept is difficult to define.\n3. The results indicate a major change.",
    "1. Many factors influence our choices.\n2. The government created a new policy.\n3. Each individual has a different role.",
  ],
  "Past tenses: дасгал 1–4": [
    "1. went, had already left\n2. was cooking, rang\n3. had never seen\n4. were waiting, started",
    "1. went, already left\n2. was cooking, rang\n3. had never seen\n4. waited, started",
    "1. went, had already left\n2. cooked, was ringing\n3. had never seen\n4. were waiting, started",
  ],
  "Conditionals: 15 өгүүлбэр": [
    "1. If it rains, we will stay at home.\n2. If I had more time, I would learn French.\n3. If she had studied, she would have passed.",
    "1. If you heat ice, it melts.\n2. If I were you, I would call him.\n3. If we had left earlier, we would have caught the bus.",
    "1. If he comes, I will tell him.\n2. If they lived here, we would meet every day.\n3. If I knew, I would have helped.",
  ],
  "Articles: a, an, the": [
    "1 a  2 the  3 an  4 -  5 the  6 a  7 -  8 the  9 an  10 the",
    "1 a  2 the  3 an  4 the  5 the  6 a  7 -  8 a  9 an  10 the",
    "1 the  2 the  3 an  4 -  5 a  6 a  7 -  8 the  9 a  10 the",
  ],
};
// How a class has changed over the last eight weeks, for the director to notice: above 0 it got better, below 0 it slipped.
const TRENDS = { "EAM-21": -0.42, "IE-07": -0.3, "EAM-22": -0.14, "EAM-19": 0.3 };
const FEEDBACK = [
  "Сайн байна! Дараагийн удаа жишээгээ илүү тодорхой бичээрэй.",
  "Бүтэц нь цэгцтэй. Дүрмийн жижиг алдаануудаа анхаараарай.",
  "Маш сайн ахиц гарлаа. Үргэлжлүүлээрэй!",
  "Overview дутуу байна. Гол чиг хандлагуудыг эхэнд нь нэгтгэж бичээрэй.",
  "Цагтаа илгээж, бүх асуултад хариулсан нь сайн байна.",
];

/** An instant from a date and an hour in Ulaanbaatar. */
const at = (date, time = "12:00") => `${date}T${time}:00+08:00`;

export async function seedDemo(db) {
  const today = ubToday();
  const now = Date.now();
  const past = (instant) => Date.parse(instant) <= now;
  const ago = (days) => addDays(today, -days);
  const atMost = (instant) => (past(instant) ? instant : new Date(now - 60_000 * whole(5, 90)).toISOString());
  const insert = async (table, list) => {
    for (let i = 0; i < list.length; i += 4000) {
      const part = list.slice(i, i + 4000);
      const fields = [...new Set(part.flatMap(Object.keys))].map((f) => `"${f}"`).join(", ");
      await db.query(`insert into ${table} (${fields}) select ${fields} from json_populate_recordset(null::${table}, $1::json)`, [JSON.stringify(part)]);
    }
  };

  // These rows are nobody's edits, and their XP comes in one pass at the end. Row triggers would also restamp old homework with today.
  const bulk = ["attendance", "exam_results", "homework", "xp_events", "payments"];
  await db.script(`
    select set_config('eam.audit', 'off', false), set_config('eam.xp', 'off', false);
    ${bulk.map((t) => `alter table public.${t} disable trigger user;`).join("\n")}
  `);

  // ------------------------------------------------------------------------------------------------------------- people who sign in
  const accounts = [];
  /** An account the way Supabase Auth makes one: the row first, then the role. `note` puts it on the demo's front page. */
  const account = (email, fullName, role, note, seen = whole(1, 70)) => {
    const user = { id: uuid(), email, role, fullName, note, seen };
    accounts.push(user);
    return user.id;
  };
  const director = account("zahiral@example.org", "Ж. Отгонбаяр", "director", "Орлого, элсэлт, ирц, багш нарын үзүүлэлт", 3);
  const office = account("alba@example.org", "С. Энхцэцэг", "admin", "Сурагч, анги, төлбөр, хүсэлт, шилжилт", 1);
  const manager = account("menejer@example.org", "Т. Болормаа", "manager", undefined, 6);
  const info = account("medeelel@example.org", "А. Нандинцэцэг", "info", "Сонирхогч, бүртгэл, хуваарь", 2);
  const engineer = account("engineer@example.org", "И. Санчир", "engineer", "Системийн байдал, алдаа, эрх олгох", 1);
  const teachers = TEACHERS.map(([full_name, color, hourly_rate, employment], i) => {
    const notes = ["Олон ангитай, шалгах даалгавартай", "Өөр багшийн нүдээр"];
    return {
      id: uuid(),
      full_name,
      color,
      hourly_rate,
      employment,
      phone: phone(),
      email: `bagsh${i + 1}@example.org`,
      hired_on: ago(900 - i * 110),
      specialties: i < 3 ? ["ielts", "general"] : i < 5 ? ["ielts"] : ["general"],
      // The last one has no access yet, so the engineer has somebody to let in.
      profile_id: i < 5 ? account(`bagsh${i + 1}@example.org`, full_name, "teacher", notes[i], whole(1, 30)) : null,
    };
  });

  // ------------------------------------------------------------------------------------------------------------- courses and classes
  const [deck] = await db.query("select id from public.vocab_decks order by created_at limit 1");
  const courses = COURSES.map(([code, name, program, level, total_sessions, price, stages, description]) => {
    return { id: uuid(), code, name, program, level, total_sessions, session_minutes: 90, price, stages, description, vocab_deck_id: deck.id, is_active: true };
  });
  const courseOf = Object.fromEntries(courses.map((c) => [c.code, c]));

  const numbers = { PRO: 10, GR: 4, AR: 3, IE: 6 };
  const plans = [...PROGRAMME.map((days) => ["PRO", days]), ...ALONE].sort((a, b) => b[1] - a[1]);
  const stages = [];
  const monday = (date) => addDays(date, 1 - isoWeekday(date));
  let running = 0;
  const classes = plans.map(([code, days], n) => {
    const course = courseOf[code];
    const start_date = monday(ago(days));
    const end_date = addDays(
      addMonths(
        start_date,
        course.stages.reduce((sum, s) => sum + s.months, 0),
      ),
      -1,
    );
    const current = end_date >= today;
    const slot = SLOTS[(current ? running : n) % SLOTS.length];
    const mine = current && running % 2 === 0 && running < 10;
    if (current) running++;
    const group = {
      id: uuid(),
      code: `${code === "PRO" ? "EAM" : code}-${String(numbers[code]++).padStart(2, "0")}`,
      course_id: course.id,
      start_date,
      end_date,
      weekdays: slot.weekdays,
      start_time: slot.start,
      end_time: slot.end,
      capacity: pick([12, 12, 14]),
      status: end_date < today ? "completed" : start_date <= today ? "active" : "planned",
    };
    let months = 0;
    course.stages.forEach((stage, i) => {
      const from = addMonths(start_date, months);
      months += stage.months;
      const to = addDays(addMonths(start_date, months), -1);
      // One teacher for each stage, free at that hour. The first teacher has five of today's classes.
      const free = teachers.filter((t) => !stages.some((s) => s.teacher_id === t.id && s.slot === slot && s.start_date <= to && from <= s.end_date));
      // The days they already teach while this stage runs.
      const shared = (s) => Math.max(0, Date.parse(s.end_date < to ? s.end_date : to) - Date.parse(s.start_date > from ? s.start_date : from));
      const load = (t) => stages.filter((s) => s.teacher_id === t.id).reduce((sum, s) => sum + shared(s), 0) + random();
      const teacher = mine && from <= today && today <= to && free.includes(teachers[0]) ? teachers[0] : free.sort((a, b) => load(a) - load(b))[0];
      stages.push({ group_id: group.id, position: i + 1, name: stage.name, start_date: from, end_date: to, teacher_id: teacher.id, slot });
    });
    return group;
  });
  const stagesOf = (group) => stages.filter((s) => s.group_id === group.id);
  const stageOn = (group, date) => stagesOf(group).findLast((s) => s.start_date <= date) ?? stagesOf(group)[0];
  for (const group of classes) group.teacher_id = stageOn(group, today).teacher_id;
  /** How far the students of a class are from their usual selves on a day (TRENDS). */
  const mood = (group, date) => {
    const trend = TRENDS[group.code] ?? 0;
    const weeks = Math.min((Date.parse(today) - Date.parse(date)) / 604_800_000, 8);
    return trend < 0 ? trend * (1 - weeks / 8) : -trend * (weeks / 8);
  };

  // ------------------------------------------------------------------------------------------------------------- students
  const students = [];
  const enrollments = [];
  const payments = [];
  const names = new Set();
  const person = () => {
    for (;;) {
      const gender = chance(0.58) ? "female" : "male";
      const [last_name, first_name] = [pick(FATHERS), pick(gender === "female" ? GIRLS : BOYS)];
      if (names.has(last_name + first_name)) continue;
      names.add(last_name + first_name);
      return { last_name, first_name, gender };
    }
  };
  for (const group of classes) {
    const course = courses.find((c) => c.id === group.course_id);
    const seats = group.status === "planned" ? whole(3, 6) : group.status === "active" ? whole(8, group.capacity - 1) : whole(7, 11);
    for (let n = 0; n < seats; n++) {
      const joined = addDays(group.start_date, -whole(1, 24));
      const created = joined > today ? ago(whole(0, 6)) : joined;
      const leaving = TRENDS[group.code] < -0.4 && n < 2;
      const dropped = leaving || (group.status !== "planned" && chance(group.status === "active" ? 0.04 : 0.09));
      const birth_year = Number(today.slice(0, 4)) - whole(15, 27);
      const child = Number(today.slice(0, 4)) - birth_year < 18;
      const id = uuid();
      const who = person();
      const current = group.status !== "completed" && !dropped;
      const email = `suragch${students.length + 1}@example.org`;
      // Most students of today's classes have their access; a few have not opened it yet, and their first visit asks for their details.
      const visited = current && group.status === "active" && chance(0.86);
      const profile_id =
        current && (visited || chance(0.5)) ? account(email, `${who.last_name} ${who.first_name}`, "student", undefined, visited ? whole(1, 90) : null) : null;
      students.push({
        ...who,
        id,
        phone: phone(),
        email,
        guardian_name: child ? `${pick(FATHERS)}` : null,
        guardian_phone: child ? phone() : null,
        birth_year,
        level: pick(course.level === "b2" ? ["b2", "b2", "c1"] : ["a2", "b1", "b1", "b2"]),
        target_score: pick([6, 6.5, 6.5, 7, 7, 7.5]),
        status: dropped ? "dropped" : current ? "active" : "graduated",
        source: pick(["facebook", "facebook", "instagram", "instagram", "referral", "referral", "walk_in", "website", "event"]),
        created_at: atMost(at(created, `${whole(10, 18)}:${whole(10, 59)}`)),
        profile_id,
        details_at: visited ? at(addDays(group.start_date, 1), "20:15") : null,
        // Only for this file: how steady they are, and whose class they are in.
        steady: between(0.8, 0.99),
        group,
      });
      const enrollment = { id: uuid(), student_id: id, group_id: group.id, enrolled_on: created, tuition: course.price, discount: 0, status: "active" };
      if (chance(0.14)) enrollment.discount = course.price * 0.1;
      enrollment.status = dropped ? "dropped" : group.status === "completed" ? "completed" : "active";
      enrollments.push(enrollment);

      // Tuition in one to three parts, a month apart. What is not yet due, or was forgotten, is the balance.
      const due = enrollment.tuition - enrollment.discount;
      const parts = due > 1_000_000 ? pick([1, 1, 2, 2, 3]) : 1;
      for (let i = 0; i < parts; i++) {
        const paid_on = addDays(i === 0 ? created : addMonths(group.start_date, i), i === 0 ? whole(0, 2) : whole(0, 6));
        const forgotten = (dropped && i > 0) || (group.status !== "completed" && chance(i === 0 ? 0.03 : 0.07));
        if (paid_on > today || forgotten) break;
        payments.push({
          id: uuid(),
          enrollment_id: enrollment.id,
          student_id: id,
          amount: Math.round(due / parts / 1000) * 1000,
          method: pick(["transfer", "transfer", "transfer", "qpay", "qpay", "card", "cash"]),
          paid_on,
          received_by: pick([office, manager]),
          created_at: atMost(at(paid_on, `${whole(10, 18)}:${whole(10, 59)}`)),
        });
      }
    }
  }
  payments.sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Three students for the front page: a steady one, one who is just starting, and one who has never signed in.
  const mine = classes.filter((g) => g.teacher_id === teachers[0].id && g.status === "active");
  const roster = (group) => students.filter((s) => s.group === group && s.status === "active");
  const star = roster(mine[0])[0];
  const beginner = roster(mine.at(-1))[0];
  const newcomer = roster(mine[1])[0];
  for (const [student, note, steady] of [
    [star, "Олон сар сурч байгаа, XP болон амжилттай", 0.97],
    [beginner, "Саяхан эхэлсэн", 0.9],
    [newcomer, "Анх удаа нэвтэрч байгаа", 0.9],
  ]) {
    let login = accounts.find((a) => a.id === student.profile_id);
    if (!login) {
      student.profile_id = account(student.email, `${student.last_name} ${student.first_name}`, "student");
      login = accounts.at(-1);
    }
    Object.assign(login, { note, seen: student === newcomer ? null : 4 });
    Object.assign(student, { steady, details_at: student === newcomer ? null : (student.details_at ?? at(ago(4), "20:00")) });
  }
  Object.assign(newcomer, {
    last_name: "",
    first_name: newcomer.email.split("@")[0],
    gender: null,
    birth_year: null,
    guardian_name: null,
    guardian_phone: null,
    // Added by Gmail alone: the first visit asks for the phone too.
    phone: null,
  });

  // ------------------------------------------------------------------------------------------------------------- write them
  await insert(
    "auth.users",
    accounts.map((a) => ({
      id: a.id,
      email: a.email,
      raw_user_meta_data: { full_name: a.fullName, demo: a.note },
      raw_app_meta_data: { provider: "google" },
      created_at: at(ago(a.role === "student" ? 60 : 400)),
      last_sign_in_at: a.seen ? new Date(now - a.seen * 3_600_000).toISOString() : null,
      email_confirmed_at: at(ago(60)),
    })),
  );
  await db.query("insert into private.engineer_accounts (user_id, note) values ($1, 'demo')", [engineer]);
  await db.query("insert into auth.identities (user_id, provider) select id, 'google' from auth.users where last_sign_in_at is not null");
  await db.query(
    `update auth.users u set raw_app_meta_data = u.raw_app_meta_data || jsonb_build_object('role', r.role)
     from json_to_recordset($1::json) as r (id uuid, role text) where r.id = u.id`,
    [JSON.stringify(accounts.map(({ id, role }) => ({ id, role })))],
  );
  const without = (list, ...fields) => list.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !fields.includes(key))));
  await insert("public.teachers", teachers);
  await insert("public.courses", courses);
  await insert("public.groups", classes);
  await insert("public.class_stages", without(stages, "slot"));
  // The code (EAM-0001, ...) comes from the table's own sequence, in the order they registered.
  students.sort((a, b) => a.created_at.localeCompare(b.created_at));
  await insert("public.students", without(students, "steady", "group"));
  await insert("public.enrollments", enrollments);
  await insert("public.payments", payments);

  // ------------------------------------------------------------------------------------------------------------- lessons and attendance
  await db.script(`
    select public.generate_group_sessions(id) from public.groups;
    update public.class_sessions s set teacher_id = t.teacher_id
    from public.class_stages t
    where t.group_id = s.group_id and (s.starts_at at time zone 'Asia/Ulaanbaatar')::date between t.start_date and t.end_date;
  `);
  const lessons = await db.query("select id, group_id, starts_at, ends_at from public.class_sessions where ends_at < now() order by starts_at");
  const attendance = [];
  const changed = [];
  const lessonsOf = Map.groupBy(lessons, (l) => l.group_id);
  for (const group of classes) {
    const held = lessonsOf.get(group.id) ?? [];
    held.forEach((lesson, i) => {
      const date = new Date(lesson.starts_at.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
      if (chance(0.012)) return changed.push({ id: lesson.id, status: "cancelled", topic: null });
      // The last lesson of two of the first teacher's classes still waits for its register.
      if (i === held.length - 1 && (group === mine[0] || group === mine[2])) return undefined;
      changed.push({ id: lesson.id, status: "completed", topic: pick(TOPICS[stageOn(group, date).name]) });
      for (const student of students.filter((s) => s.group === group)) {
        if (student.status === "dropped" && i > held.length * (TRENDS[group.code] < 0 ? 0.8 : 0.4)) continue;
        const status = chance(student.steady + mood(group, date)) ? (chance(0.06) ? "late" : "present") : chance(0.25) ? "excused" : "absent";
        attendance.push({ session_id: lesson.id, student_id: student.id, status, marked_at: lesson.ends_at.toISOString() });
      }
      return undefined;
    });
  }
  await db.query(
    `update public.class_sessions s set status = c.status, topic = c.topic
     from json_to_recordset($1::json) as c (id uuid, status public.session_status, topic text) where c.id = s.id`,
    [JSON.stringify(changed)],
  );
  await insert("public.attendance", attendance);

  // ------------------------------------------------------------------------------------------------------------- exams
  const exams = [];
  const exam = (student, kind, date, overall, skills, note = null) => {
    if (date > today || (student.status === "dropped" && kind !== "placement")) return;
    exams.push({ id: uuid(), student_id: student.id, exam: kind, taken_on: date, overall, ...skills, note, created_at: at(date, "17:00") });
  };
  for (const student of students) {
    if (student === newcomer) continue;
    const { group } = student;
    const placed = student.created_at.slice(0, 10);
    const ability = between(-0.4, 0.5) + (student.steady - 0.85) * 2;
    exam(student, "placement", placed, Math.round(between(35, 80)), {}, "Элсэлтийн түвшин тогтоох шалгалт");
    for (const stage of stagesOf(group)) {
      if (stage.name !== "IELTS") {
        exam(student, "level_test", stage.end_date, Math.min(100, Math.round(between(62, 88) + ability * 12)), {}, `${stage.name}: үе шатны шалгалт`);
        continue;
      }
      for (let n = 0; n < 4; n++) {
        const skill = () => Math.min(9, Math.max(4, half(5.1 + ability + n * 0.35 + between(-0.5, 0.6))));
        const [listening, reading, writing, speaking] = [skill(), skill(), skill() - 0.5, skill()];
        exam(student, "ielts_mock", addDays(stage.start_date, 8 + n * 24), half((listening + reading + writing + speaking) / 4), {
          listening,
          reading,
          writing,
          speaking,
        });
      }
    }
  }
  await insert("public.exam_results", exams);

  // ------------------------------------------------------------------------------------------------------------- homework
  const homework = [];
  const submissions = [];
  const xp = [];
  for (const group of classes.filter((g) => g.status === "active")) {
    const days = [-54, -50, -45, -41, -36, -31, -27, -24, -20, -17, -13, -10, -6, -3, -1, 1, 4];
    const set = days.filter((d) => addDays(today, d) > addDays(group.start_date, 1));
    set.forEach((d, n) => {
      const date = addDays(today, d);
      const given = addDays(date, -4) < group.start_date ? group.start_date : addDays(date, -4);
      const list = HOMEWORK[stageOn(group, given).name];
      const [title, skill, instructions, max_score] = list[n % list.length];
      const letters = title.includes("True") ? ["T", "F", "NG"] : ["A", "B", "C", "D"];
      const questions = () => Array.from({ length: Math.min(max_score, 13) }, (_, i) => `${i + 1} ${pick(letters)}`).join("  ");
      const task = { id: uuid(), group_id: group.id, title, skill, instructions, max_score, due_at: at(date, "23:00"), created_at: atMost(at(given, "19:40")) };
      task.created_by = teachers.find((t) => t.id === group.teacher_id).profile_id;
      homework.push({ ...task, updated_at: task.created_at });
      for (const student of roster(group)) {
        if (student === newcomer || !chance(d > 0 ? 0.2 : student.steady - 0.04 + mood(group, date))) continue;
        const late = d < -1 && chance(0.08);
        const submitted_at = atMost(new Date(Date.parse(task.due_at) - (late ? -20 : between(2, d > 0 ? 100 : 50)) * 3_600_000).toISOString());
        // The marking of the last few days waits for the teacher.
        const reviewed = d < -3 || (d < 0 && chance(0.5));
        const slip = mood(group, date) / 2;
        const score = skill === "grammar" || max_score > 9 ? Math.round(max_score * (between(0.6, 1) + slip)) : half(between(5.2, 7.5) + slip * 9);
        submissions.push({
          id: uuid(),
          homework_id: task.id,
          student_id: student.id,
          answer: skill === "speaking" ? null : (ANSWERS[title]?.[submissions.length % ANSWERS[title].length] ?? questions()),
          link_url: skill === "speaking" ? "https://example.com/duu-bichleg" : null,
          status: reviewed ? "reviewed" : "submitted",
          submitted_at,
          score: reviewed ? score : null,
          feedback: reviewed && chance(0.8) ? pick(FEEDBACK) : null,
          reviewed_by: reviewed ? task.created_by : null,
          reviewed_at: reviewed ? atMost(at(addDays(date, 1), "18:20")) : null,
        });
        if (Date.parse(submitted_at) <= Date.parse(task.due_at)) {
          xp.push({ student_id: student.id, source: "homework_submitted", ref_id: task.id, points: 10, created_at: submitted_at });
        }
      }
    });
  }
  await insert("public.homework", homework);
  await insert("public.homework_submissions", submissions);

  // ------------------------------------------------------------------------------------------------------------- daily words
  // The starter deck has three days of words; the demo repeats them to fill a month.
  const opened = 13;
  await db.query("update public.vocab_decks set starts_on = $1 where id = $2", [ago(opened), deck.id]);
  await db.query(
    `insert into public.vocab_words (deck_id, day_no, seq, word, phonetic, part_of_speech, meaning, example)
     select w.deck_id, w.day_no + 3 * k, w.seq, w.word, w.phonetic, w.part_of_speech, w.meaning, w.example
     from public.vocab_words w cross join generate_series(1, 9) k where w.deck_id = $1`,
    [deck.id],
  );
  const days = [];
  const known = [];
  for (const student of students.filter((s) => s.status === "active" && s.group.status === "active" && s !== newcomer)) {
    const first = student.group.start_date > ago(opened) ? student.group.start_date : ago(opened);
    let streak = 0;
    for (let day_no = 1, date = first; date <= today; day_no++, date = addDays(date, 1)) {
      const done = student === star ? date !== today && day_no !== 3 : date === today ? chance(0.25) : chance(student.steady - 0.2);
      streak = done ? streak + 1 : 0;
      known.push({
        student_id: student.id,
        day_no,
        updated_at: atMost(at(date, "21:00")),
        words: done ? 50 : student === star && date === today ? 32 : chance(0.5) ? whole(5, 40) : 0,
      });
      if (!done) continue;
      const completed_at = atMost(at(date, `${whole(19, 22)}:${whole(10, 59)}`));
      days.push({ student_id: student.id, deck_id: deck.id, day_no, completed_on: date, completed_at });
      xp.push({ student_id: student.id, source: "vocab_day", ref_id: `${deck.id}:${day_no}`, points: 15, created_at: completed_at });
      if (streak % 7 === 0) xp.push({ student_id: student.id, source: "vocab_streak_7", ref_id: date, points: 50, created_at: completed_at });
    }
  }
  await insert("public.vocab_days", days);
  await db.query(
    `insert into public.vocab_progress (student_id, word_id, known, reviews, updated_at)
     select k.student_id, w.id, true, 1, k.updated_at
     from json_to_recordset($1::json) as k (student_id uuid, day_no integer, updated_at timestamptz, words integer)
     join public.vocab_words w on w.deck_id = $2 and w.day_no = k.day_no and w.seq <= k.words`,
    [JSON.stringify(known), deck.id],
  );

  // ------------------------------------------------------------------------------------------------------------- portal profiles and XP
  const avatars = ["owl", "fox", "panda", "tiger", "whale", "eagle", "koala", "penguin", "lion", "rabbit"];
  const goals = ["IELTS 7.0 авч гадаадад сурах", "Магистрт элсэх", "Чөлөөтэй ярьдаг болох", "Ажлын байрандаа англиар харилцах"];
  const profiles = students
    .filter((s) => s.details_at && (s === star || chance(0.75)))
    .map((s) => ({
      student_id: s.id,
      nickname: chance(0.3) ? pick(["Nomi", "Bilge", "Suld", "Ananda", "Misheel", "Uugii"]) : null,
      avatar: pick(avatars),
      goal: pick(goals),
      interests: [pick(["Кино", "Ном", "Аялал"]), pick(["Спорт", "Хөгжим", "Технологи"])],
      leaderboard_opt_in: true,
      completed_at: s.details_at,
    }));
  await insert("public.student_profiles", profiles);
  for (const p of profiles) xp.push({ student_id: p.student_id, source: "profile_completed", ref_id: "profile", points: 30, created_at: p.completed_at });
  const praise = ["Хичээлдээ идэвхтэй оролцсон", "Найздаа тусалсан", "Илтгэлээ сайн бэлтгэсэн", "Сайн асуулт асуусан"];
  for (const group of classes.filter((g) => g.status === "active")) {
    for (const student of roster(group).filter((s) => s !== newcomer && (s === star || chance(0.35)))) {
      const awarded_by = teachers.find((t) => t.id === group.teacher_id).profile_id;
      const created_at = atMost(at(ago(whole(0, 12)), "17:45"));
      if (created_at.slice(0, 10) < group.start_date) continue;
      xp.push({ student_id: student.id, source: "teacher_award", ref_id: uuid(), points: pick([10, 15, 20]), note: pick(praise), awarded_by, created_at });
    }
  }
  await db.query("select private.backfill_xp()");
  await insert("public.xp_events", xp);
  await db.query("select private.evaluate_badges(id) from public.students where status = 'active'");

  // ------------------------------------------------------------------------------------------------------------- the office's work
  const requests = [
    ["leave", "Гэр бүлийн шалтгаанаар хоёр өдөр хичээлдээ ирж чадахгүй нь.", 1, 2, "pending", 0],
    ["makeup", "Өнгөрсөн лхагва гарагийн хичээлийг өөр ангитай нөхөж болох уу?", null, null, "pending", 0],
    ["transfer", "Ажлын цаг өөрчлөгдсөн тул оройн анги руу шилжих боломжтой юу?", null, null, "pending", 1],
    ["certificate", "Ажилдаа өгөх суралцаж байгаа тодорхойлолт хэрэгтэй байна.", null, null, "pending", 2],
    ["leave", "Эмчийн үзлэгтэй.", -6, -6, "approved", 7],
    ["pause", "Нэг сар хөдөө явах тул түр завсарлах хүсэлтэй.", null, null, "rejected", 12],
    ["certificate", "Визний материалд тодорхойлолт хэрэгтэй.", null, null, "approved", 15],
    ["makeup", "Ханиадтай байсан тул хичээлээ нөхмөөр байна.", null, null, "approved", 20],
  ];
  const askers = classes
    .filter((g) => g.status === "active")
    .flatMap((g) =>
      roster(g)
        .filter((s) => s.details_at)
        .slice(1, 3),
    );
  await insert(
    "public.student_requests",
    requests.map(([kind, details, from, to, status, days], i) => ({
      id: uuid(),
      student_id: (i === 1 ? star : askers[(i * 3) % askers.length]).id,
      kind,
      details,
      date_from: from === null ? null : addDays(today, from),
      date_to: to === null ? null : addDays(today, to),
      status,
      created_at: new Date(now - (days * 24 + whole(1, 5)) * 3_600_000).toISOString(),
      handled_by: status === "pending" ? null : office,
      handled_at: status === "pending" ? null : at(ago(Math.max(days - 1, 0)), "11:00"),
      response: status === "approved" ? "Зөвшөөрлөө." : status === "rejected" ? "Ангийн хуваарь дуусах дөхсөн тул одоогоор боломжгүй." : null,
    })),
  );

  const interests = ["ielts", "ielts", "ielts", "general", "general", "speaking"];
  const leads = Array.from({ length: 150 }, (_, i) => {
    const days = i < 60 ? whole(0, 45) : whole(46, 420);
    const open = i < 60 && chance(0.6);
    const stage = open ? pick(["new", "new", "contacted", "contacted", "placement_test", "trial"]) : pick(["enrolled", "enrolled", "lost"]);
    const tested = !["new", "contacted"].includes(stage);
    const who = person();
    return {
      id: uuid(),
      full_name: `${who.last_name} ${who.first_name}`,
      phone: phone(),
      email: chance(0.4) ? `sonirhogch${i}@example.org` : null,
      source: pick(["facebook", "facebook", "instagram", "instagram", "referral", "walk_in", "website", "event"]),
      interest: pick(interests),
      stage,
      placement_level: tested ? pick(["a2", "b1", "b1", "b2"]) : null,
      next_follow_up: open ? addDays(today, whole(-2, 9)) : null,
      assigned_to: pick([info, info, manager]),
      note: stage === "lost" ? pick(["Цаг нь таараагүй", "Өөр газар сонгосон"]) : stage === "trial" ? "Туршилтын хичээлд суусан" : null,
      created_at: new Date(now - (days * 24 + whole(1, 9)) * 3_600_000).toISOString(),
    };
  });
  await insert("public.leads", leads);

  const todo = [
    [office, "Шинэ ангийн сурах бичиг захиалах", 1],
    [office, "Төлбөрийн үлдэгдэлтэй сурагчид руу залгах", 0],
    [office, "Дараа сарын хуваарийг багш нартай ярих", 4],
    [office, "Гэрчилгээ хэвлүүлэх", -1],
    [manager, "Mock шалгалтын өрөө бэлдэх", 2],
    [info, "Нээлттэй хаалганы өдрийн зар тавих", 3],
    [info, "Туршилтын хичээлд бүртгүүлсэн хүмүүст сануулах", 0],
    [director, "Улирлын тайлан үзэх", 2],
    [director, "Түрээсийн гэрээ сунгах", 9],
    [teachers[0].profile_id, "Mock шалгалтын дүн оруулах", 1],
    [teachers[0].profile_id, "Speaking club-ийн сэдэв бэлдэх", 3],
  ];
  await insert(
    "public.tasks",
    todo.map(([assigned_to, title, days], i) => {
      const done = i % 5 === 3;
      return {
        id: uuid(),
        title,
        assigned_to,
        created_by: i % 3 ? assigned_to : office,
        due_date: addDays(today, days),
        done,
        done_at: done ? at(ago(1), "16:00") : null,
      };
    }),
  );

  // A few students changed class this month.
  const moves = classes.filter((g) => g.status === "active" && g.code.startsWith("EAM"));
  for (let i = 0; i < 5; i++) {
    const [from, to] = [moves[i], moves[i + 1]];
    const student = roster(to).find((s) => s !== star && s !== beginner && s !== newcomer);
    const moved_at = at(ago(3 + i * 5), "15:30");
    const { tuition, discount } = enrollments.find((e) => e.student_id === student.id);
    await insert("public.enrollments", [
      { id: uuid(), student_id: student.id, group_id: from.id, enrolled_on: from.start_date, tuition, discount, status: "transferred" },
    ]);
    await insert("public.transfers", [{ id: uuid(), student_id: student.id, from_group: from.id, to_group: to.id, moved_by: office, moved_at }]);
  }

  await insert(
    "public.teacher_shifts",
    teachers.flatMap((t, i) =>
      [1, 2, 3, 4, 5, 6]
        .filter((weekday) => i < 3 || weekday % 2 === i % 2)
        .map((weekday) => ({ id: uuid(), teacher_id: t.id, weekday, start_time: i < 3 ? "09:00" : "14:00", end_time: i < 3 ? "18:00" : "20:00" })),
    ),
  );
  const work = [
    ["prep", "Mock шалгалтын материал бэлтгэсэн", 2],
    ["meeting", "Багш нарын хурал", 1.5],
    ["substitute", "Өвчтэй багшийн оронд орсон", 1.5],
    ["event", "Speaking club", 2],
  ];
  await insert(
    "public.teacher_work_logs",
    // Some take far more of it than others.
    teachers.flatMap((t, i) =>
      Array.from({ length: [26, 14, 34, 8, 18, 4][i] }, () => {
        const [kind, note, hours] = pick(work);
        return { id: uuid(), teacher_id: t.id, work_date: ago(whole(0, 170)), hours, kind, note };
      }),
    ),
  );

  // ------------------------------------------------------------------------------------------------------------- money going out
  const pay = await db.query(`
    select to_char(date_trunc('month', s.starts_at at time zone 'Asia/Ulaanbaatar'), 'YYYY-MM-DD') as month,
           sum(extract(epoch from s.ends_at - s.starts_at) / 3600 * t.hourly_rate)::integer as amount
    from public.class_sessions s join public.teachers t on t.id = s.teacher_id
    where s.status = 'completed' group by 1`);
  const expenses = [];
  for (let month = addMonths(startOfMonth(today), -14); month <= today; month = addMonths(month, 1)) {
    const costs = [
      ["rent", 4_500_000, 2, "Байрны түрээс"],
      ["salary", 6_200_000, 24, "Ажилтнуудын цалин"],
      ["salary", pay.find((p) => p.month === addMonths(month, -1))?.amount ?? 0, 4, "Багш нарын цагийн хөлс"],
      ["marketing", between(900_000, 2_200_000), 10, "Facebook, Instagram зар"],
      ["materials", between(300_000, 900_000), 12, "Сурах бичиг, хэвлэл"],
      ["utilities", between(500_000, 800_000), 15, "Цахилгаан, дулаан, интернэт"],
    ];
    for (const [category, amount, day, description] of costs) {
      const spent_on = addDays(month, day);
      if (amount > 0 && spent_on <= today) {
        expenses.push({
          id: uuid(),
          category,
          amount: Math.round(amount / 10_000) * 10_000,
          spent_on,
          description,
          created_by: office,
          created_at: at(spent_on, "09:30"),
        });
      }
    }
  }
  await insert("public.expenses", expenses);

  // ------------------------------------------------------------------------------------------------------------- the engineer's records
  const faults = [
    ["canceling statement due to statement timeout", "web", "database", "/students", 4],
    ["Google sign-in failed: no code", "portal", "action", "/auth/callback", 2],
    ["Failed to fetch", "web", "client", "/teacher/homework", 3],
  ];
  await insert(
    "public.app_errors",
    faults.flatMap(([message, app, kind, route, times], f) =>
      Array.from({ length: times }, (_, i) => {
        const who = pick(accounts.filter((a) => a.role === (app === "portal" ? "student" : "teacher")));
        const occurred_at = new Date(now - (f * 20 + i * 31 + 2) * 3_600_000).toISOString();
        return { occurred_at, app, kind, route, path: route, message, fingerprint: `de30${f}`.padEnd(32, "0"), user_id: who.id, user_role: who.role };
      }),
    ),
  );
  const edits = [
    ...payments.slice(-9).map((p) => [p.created_at, p.received_by, "insert", "payments", p.id, { amount: p.amount, method: p.method }]),
    ...enrollments
      .slice(-5)
      .map((e, i) => [new Date(now - (i * 9 + 3) * 3_600_000).toISOString(), manager, "insert", "enrollments", e.id, { tuition: e.tuition }]),
    ...students.slice(-5).map((s, i) => [s.created_at, i % 2 ? info : office, "insert", "students", s.id, { first_name: s.first_name }]),
    [new Date(now - 26 * 3_600_000).toISOString(), engineer, "update", "profiles", teachers[4].profile_id, { is_active: [false, true] }],
  ].sort((a, b) => a[0].localeCompare(b[0]));
  const roleOf = Object.fromEntries(accounts.map((a) => [a.id, a.role]));
  await db.query(
    `insert into public.audit_log (at, actor_id, actor_role, action, table_name, row_id, changes)
     select * from json_to_recordset($1::json)
       as r (at timestamptz, actor_id uuid, actor_role public.app_role, action text, table_name text, row_id text, changes jsonb)`,
    [
      JSON.stringify(
        edits.map(([when, actor, action, table, row, changes]) => ({
          at: when,
          actor_id: actor,
          actor_role: roleOf[actor],
          action,
          table_name: table,
          row_id: row,
          changes,
        })),
      ),
    ],
  );

  await db.script(`
    ${bulk.map((t) => `alter table public.${t} enable trigger user;`).join("\n")}
    select set_config('eam.audit', 'on', false), set_config('eam.xp', 'on', false);
    analyze;
    select private.record_usage();
    insert into private.usage_snapshots (day, database_bytes, storage_bytes, active_users, students)
    select u.day - n, u.database_bytes - n * 95000, 0, greatest(u.active_users - n / 3, 5), greatest(u.students - n / 2, 1)
    from private.usage_snapshots u cross join generate_series(1, 60) n on conflict do nothing;
  `);

  const [clash] = await db.query(`
    select a.code || ' / ' || b.code as classes
    from public.class_stages s join public.class_stages o on o.teacher_id = s.teacher_id and o.group_id > s.group_id
      and s.start_date <= o.end_date and o.start_date <= s.end_date
    join public.groups a on a.id = s.group_id join public.groups b on b.id = o.group_id
    where a.weekdays && b.weekdays and a.start_time < b.end_time and b.start_time < a.end_time limit 1`);
  if (clash) throw new Error(`The demo data double-books a teacher: ${clash.classes}`);
}
