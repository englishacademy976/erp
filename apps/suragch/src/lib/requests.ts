import type { Enums } from "@eam/db";
import { ArrowLeftRight, CalendarClock, CalendarOff, CirclePause, FileBadge, KeyRound, MessageSquare, type LucideIcon } from "lucide-react";

export type RequestKind = Enums<"request_kind">;

/** What each kind of request is for, and which dates it asks for. Password resets are old: students now sign in with Google. */
export const REQUEST_KINDS: Record<
  RequestKind,
  {
    icon: LucideIcon;
    title: string;
    description: string;
    dates: "range" | "from" | "from-optional-to" | "none";
    fromLabel?: string;
    toLabel?: string;
    placeholder: string;
  }
> = {
  leave: {
    icon: CalendarOff,
    title: "Чөлөөний хүсэлт",
    description: "Хичээлээс чөлөө авах. Зөвшөөрөгдвөл тэдгээр өдрийн ирц чөлөөтэй гэж бүртгэгдэнэ.",
    dates: "range",
    fromLabel: "Эхлэх өдөр",
    toLabel: "Дуусах өдөр",
    placeholder: "Жишээ нь: Эмнэлэгт үзүүлэх тул 2 өдөр чөлөө авна.",
  },
  makeup: {
    icon: CalendarClock,
    title: "Нөхөх хичээл",
    description: "Тасалсан хичээлээ өөр цагт нөхөж орох.",
    dates: "from",
    fromLabel: "Тасалсан хичээлийн өдөр",
    placeholder: "Аль хичээлийг, ямар цагт нөхөж орох боломжтойгоо бичнэ үү.",
  },
  transfer: {
    icon: ArrowLeftRight,
    title: "Анги, цаг солих",
    description: "Өөр цагийн эсвэл өөр түвшний ангид шилжих.",
    dates: "none",
    placeholder: "Ямар цаг эсвэл ангид, ямар шалтгаанаар шилжих хүсэлтэй байгаагаа бичнэ үү.",
  },
  pause: {
    icon: CirclePause,
    title: "Сургалт түр зогсоох",
    description: "Сургалтаа тодорхой хугацаанд зогсоож, дараа нь үргэлжлүүлэх.",
    dates: "from-optional-to",
    fromLabel: "Зогсоох өдөр",
    toLabel: "Үргэлжлүүлэх өдөр (мэдэж байвал)",
    placeholder: "Шалтгаанаа товч бичнэ үү.",
  },
  certificate: {
    icon: FileBadge,
    title: "Тодорхойлолт авах",
    description: "Академид суралцаж буйг нотлох тодорхойлолт.",
    dates: "none",
    placeholder: "Хаана, ямар зорилгоор өгөхөө бичнэ үү (жишээ нь: ажлын газарт, визний материалд).",
  },
  other: {
    icon: MessageSquare,
    title: "Бусад хүсэлт",
    description: "Сургалтын албанд өөр асуулт, санал, хүсэлт.",
    dates: "none",
    placeholder: "Хүсэлтээ бичнэ үү.",
  },
  password_reset: {
    icon: KeyRound,
    title: "Нууц үг сэргээх",
    description: "Нэвтрэх хуудаснаас илгээсэн хүсэлт.",
    dates: "none",
    placeholder: "",
  },
};

/** The kinds a signed-in student can send, in the order they are offered. */
export const STUDENT_REQUEST_KINDS = ["leave", "makeup", "transfer", "pause", "certificate", "other"] as const satisfies readonly RequestKind[];
