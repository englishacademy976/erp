/** The academy's public name and contacts. Change them here only. */
export const ACADEMY = {
  name: "The English Academy of Mongolia",
  nameMn: "Монголын Англи Хэлний Академи",
  phone: "7000-3999",
  facebook: "https://www.facebook.com/centerIBT",
} as const;

/** What a person can sign up for. The office sees the choice on the lead. */
export const COURSES = {
  ielts: { title: "Анхан шатнаас IELTS хүртэл", note: "6 сар: дүрэм, academic reading, IELTS" },
  catchup: { title: "Нөхөх сургалт", note: "Тодорхой хэсгээ нөхөж суралцах" },
} as const;
export type CourseKey = keyof typeof COURSES;
