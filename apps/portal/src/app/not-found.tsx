import { buttonClasses } from "@eam/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-5xl">🦉</p>
      <h1 className="mt-4 text-xl font-semibold">Ийм хуудас алга</h1>
      <p className="mt-2 text-sm text-ink-muted">Холбоос буруу эсвэл хуудас устсан байна.</p>
      <Link href="/" className={`${buttonClasses()} mt-6`}>
        Нүүр хуудас руу
      </Link>
    </main>
  );
}
