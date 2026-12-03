import { buttonClasses } from "@eam/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Хуудас олдсонгүй</h1>
      <p className="mt-2 text-sm text-ink-muted">Холбоос буруу, эсвэл энэ бичлэгийг харах эрх танд байхгүй байна.</p>
      <Link href="/" className={buttonClasses({ className: "mt-6" })}>
        Хянах самбар руу
      </Link>
    </main>
  );
}
