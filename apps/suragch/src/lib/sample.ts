import "server-only";
import { addDays, isoWeekday, ubToday, type Database, type Enums } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { daysBetween } from "./learning";

// One account can see the portal as a student who does well, eleven weeks into the programme, to show what it looks like by then:
// SAMPLE_STUDENT holds the student's code (apps/suragch/.env.local). Only what that person sees changes. Nothing is written to the
// database, staff and classmates see the real record, and without the variable this file does nothing.

type Functions = Database["public"]["Functions"];
type Rows<F extends keyof Functions> = Functions[F]["Returns"];
type Client = Awaited<ReturnType<typeof createClient>>;

const WEEKS = 11;
const BACK = WEEKS * 7;
const XP = 2340;

const isSample = cache(async () => {
  const supabase = await createClient();
  return (await supabase.rpc("portal_me")).data?.[0]?.code === process.env.SAMPLE_STUDENT;
});

/** The client the portal reads through. */
export async function createPortalClient(): Promise<Pick<Client, "rpc">> {
  const supabase = await createClient();
  if (!process.env.SAMPLE_STUDENT || !(await isSample())) return supabase;
  const rpc = async (name: keyof typeof SAMPLE, args?: Record<string, unknown>) => {
    // The sample is further on than the words that are open to the real student: theirs come from the first day.
    const result = await supabase.rpc(name as never, (name === "portal_vocab_words" ? { p_day: 1 } : args) as never);
    const change = SAMPLE[name] as ((real: unknown, args: unknown, supabase: Client) => unknown) | undefined;
    return change && !result.error ? { ...result, data: await change(result.data, args, supabase) } : result;
  };
  return { rpc: rpc as unknown as Client["rpc"] };
}

/** Most days every word is known, now and then a few are not, and today's are under way. */
const knownOn = (day: number, today: number) => (day === today ? 42 : day % 13 === 0 ? 46 : 50);

const planned = (plan: Rows<"portal_vocab_plan">[number]) => Math.min(plan.total_days, plan.day_no + BACK);

function wordDays(plan: Rows<"portal_vocab_plan">[number]) {
  const today = planned(plan);
  const start = addDays(plan.start_date, -BACK);
  return Array.from({ length: today }, (_, i) => today - i).map((day_no) => {
    const known = knownOn(day_no, today);
    const date = addDays(start, day_no - 1);
    return { day_no, date, total: 50, known, completed_on: known === 50 ? date : null };
  });
}

/** The real class's stages, begun eleven weeks earlier, with two lessons missed. */
function stagesOf(real: Rows<"portal_stages">) {
  const today = ubToday();
  return real.map((s) => {
    const [start_date, end_date] = [addDays(s.start_date, -BACK), addDays(s.end_date, -BACK)];
    const behind = Math.min(1, Math.max(0, (daysBetween(start_date, today) + 1) / (daysBetween(start_date, end_date) + 1)));
    const held = Math.round(s.lessons * behind);
    return { ...s, start_date, end_date, held, missed: held > 8 ? 1 : 0 };
  });
}

const lessonsOf = async (supabase: Client, group: string) => {
  const stages = stagesOf((await supabase.rpc("portal_stages")).data ?? []).filter((s) => s.group_code === group);
  return { held: stages.reduce((n, s) => n + s.held, 0), missed: stages.reduce((n, s) => n + s.missed, 0) };
};

const HOMEWORK: [title: string, skill: Enums<"homework_skill">, daysAgo: number, score: number][] = [
  ["Reading passage: Urban growth", "reading", 2, 9],
  ["Task 1: графикийн тайлбар", "writing", 5, 8],
  ["Academic collocations", "vocabulary", 8, 10],
  ["Matching headings", "reading", 12, 8],
  ["Lecture тэмдэглэл", "listening", 16, 9],
  ["Skimming ба scanning", "reading", 20, 9],
  ["Speaking Part 2: A place", "speaking", 26, 8],
  ["Relative clauses", "grammar", 34, 10],
  ["Passive voice", "grammar", 41, 9],
  ["Conditionals", "grammar", 48, 10],
  ["Articles: a, an, the", "grammar", 55, 9],
  ["Present perfect", "grammar", 62, 8],
];
const homeworkId = (i: number) => `5a3b1e00-0000-4000-8000-0000000000${String(i + 10)}`;
const at = (daysAgo: number, time = "20:00") => `${addDays(ubToday(), -daysAgo)}T${time}:00+08:00`;

const homework = (group_code: string, course_name: string, teacher_name: string): Rows<"portal_homework"> =>
  HOMEWORK.map(([title, skill, ago, score], i) => ({
    id: homeworkId(i),
    group_code,
    course_name,
    teacher_name,
    title,
    skill,
    due_at: at(ago, "23:00"),
    max_score: 10,
    created_at: at(ago + 4),
    status: "reviewed",
    submitted_at: at(ago + 1),
    score,
  }));

const ownHomework = async (supabase: Client) => {
  const course = (await supabase.rpc("portal_courses")).data?.[0];
  return course ? homework(course.group_code, course.course_name, course.teacher_name) : [];
};

const MOCKS = [
  [4, 6.5, 7, 6.5, 6, 6.5],
  [32, 6, 6.5, 6, 5.5, 6],
  [60, 5.5, 5.5, 5.5, 5, 5.5],
] as const;

const EARNED: [label: string, points: number][] = [
  ["Өдрийн үгээ цээжилсэн", 15],
  ["Хичээлд ирсэн", 10],
  ["Даалгавраа хугацаандаа илгээсэн", 10],
  ["Өдрийн үгээ цээжилсэн", 15],
  ["7 өдөр дараалан үг цээжилсэн", 50],
  ["Хичээлд ирсэн", 10],
  ["Өдрийн үгээ цээжилсэн", 15],
  ["Шалгалтын оноо ахисан", 30],
  ["Шалгалт өгсөн", 20],
  ["5 хичээл дараалан ирсэн", 25],
];

const CLASSMATES: [name: string, avatar: string, xp: number][] = [
  ["Б. Анужин", "panda", 2190],
  ["Г. Тэмүүлэн", "tiger", 1985],
  ["Д. Марал", "koala", 1740],
  ["О. Билгүүн", "eagle", 1520],
  ["С. Энхжин", "rabbit", 1310],
];

/** What each portal function's own answer becomes. Names, class, teacher and anything new from the teacher stay real. */
const SAMPLE = {
  portal_me: (real: Rows<"portal_me">) =>
    real.map((me) => ({
      ...me,
      xp: XP,
      xp_level: 7,
      xp_title: "Аварга",
      level_min: 2100,
      next_level_min: 3000,
      badges: 11,
      target_score: me.target_score ?? 7,
    })),
  portal_courses: (real: Rows<"portal_courses">, _: unknown, supabase: Client) =>
    Promise.all(
      real.map(async (c) => ({
        ...c,
        start_date: addDays(c.start_date, -BACK),
        end_date: addDays(c.end_date, -BACK),
        lessons_done: (await lessonsOf(supabase, c.group_code)).held,
      })),
    ),
  portal_stages: stagesOf,
  portal_attendance: (real: Rows<"portal_attendance">, _: unknown, supabase: Client) =>
    Promise.all(
      real.map(async (a) => {
        const { held, missed } = await lessonsOf(supabase, a.group_code);
        const rate = held ? Math.round((1000 * (held - missed)) / held) / 10 : 0;
        return { ...a, lessons: held, present: held - missed - 1, late: 1, absent: missed, excused: 0, rate };
      }),
    ),
  portal_vocab_plan: (real: Rows<"portal_vocab_plan">) =>
    real.map((plan) => {
      const days = wordDays(plan);
      return {
        ...plan,
        start_date: addDays(plan.start_date, -BACK),
        day_no: planned(plan),
        streak: days.slice(1).findIndex((d) => !d.completed_on),
        days_done: days.filter((d) => d.completed_on).length,
        words_known: days.reduce((n, d) => n + d.known, 0),
      };
    }),
  portal_vocab_days: async (_real: unknown, _: unknown, supabase: Client) => {
    const plan = (await supabase.rpc("portal_vocab_plan")).data?.[0];
    return plan ? wordDays(plan) : [];
  },
  portal_word_growth: async (_real: unknown, _: unknown, supabase: Client) => {
    const plan = (await supabase.rpc("portal_vocab_plan")).data?.[0];
    let waiting = 0; // at weekends most of the words are left for Monday
    return (plan ? wordDays(plan) : []).reverse().map((d, i, all) => {
      waiting += d.known;
      const learned = i + 1 < all.length && isoWeekday(d.date) > 5 ? Math.min(waiting, 12) : Math.min(waiting, i + 1 < all.length ? 82 : waiting);
      waiting -= learned;
      return { day: d.date, learned };
    });
  },
  portal_vocab_words: async (real: Rows<"portal_vocab_words">, args: { p_day: number }, supabase: Client) => {
    const plan = (await supabase.rpc("portal_vocab_plan")).data?.[0];
    const known = plan ? knownOn(args.p_day, planned(plan)) : 0;
    return real.map((w) => ({ ...w, known: w.known ?? (w.seq <= known ? true : null) }));
  },
  portal_homework: async (real: Rows<"portal_homework">, _: unknown, supabase: Client) => [...real, ...(await ownHomework(supabase))],
  portal_homework_item: async (real: Rows<"portal_homework_item">, args: { p_id: string }, supabase: Client) => {
    const own = real.length ? undefined : (await ownHomework(supabase)).find((h) => h.id === args.p_id);
    if (!own) return real;
    const feedback = "Сайн ажилласан байна. Ийм байдлаар үргэлжлүүлээрэй!";
    return [{ ...own, instructions: "", resource_url: "", answer: "Хариултаа илгээсэн.", link_url: "", feedback, reviewed_at: own.due_at, can_submit: false }];
  },
  portal_results: (real: Rows<"portal_results">) => [
    ...real,
    ...MOCKS.map(([ago, overall, listening, reading, writing, speaking]) => {
      return { exam: "ielts_mock" as const, taken_on: addDays(ubToday(), -ago), overall, listening, reading, writing, speaking };
    }),
  ],
  portal_xp: () => EARNED.map(([label, points], i) => ({ created_at: at(Math.floor(i / 2) + 1), label, points, note: "" })),
  portal_badges: (real: Rows<"portal_badges">) => real.map((b, i) => (b.code === "ielts_7" ? b : { ...b, earned_at: b.earned_at ?? at(BACK - i * 6) })),
  portal_leaderboard: (real: Rows<"portal_leaderboard">) =>
    real
      .filter((r) => r.is_me)
      .flatMap((me) => [
        { ...me, rank: 1, xp: XP },
        ...CLASSMATES.map(([display_name, avatar, xp], i) => ({ ...me, rank: i + 2, display_name, avatar, xp, is_me: false })),
      ]),
};
