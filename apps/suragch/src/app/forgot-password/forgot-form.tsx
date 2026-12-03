"use client";

import { Button, Field, Input, Textarea } from "@eam/ui";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { FormStatus } from "@/components/forms";
import { requestPasswordReset } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  if (state.ok) {
    return (
      <div role="status">
        <CircleCheck className="size-9 text-positive" aria-hidden />
        <p className="mt-3 text-[15px] text-ink">{state.message}</p>
        <p className="mt-2 text-[13px] text-ink-muted">Яаралтай бол академид биеэр эсвэл утсаар хандаарай.</p>
        <Link href="/login" className="mt-5 inline-block text-[14px] font-medium text-accent hover:underline">
          Нэвтрэх хуудас руу буцах
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Бүртгэлтэй имэйл" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={200} className="h-12 rounded-xl text-[16px]" />
      </Field>
      <Field label="Тайлбар (заавал биш)" htmlFor="note" hint="Жишээ нь: утасны дугаар, анги, холбогдох цаг">
        <Textarea id="note" name="note" rows={2} maxLength={300} className="rounded-xl text-[16px]" />
      </Field>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending} className="h-12 w-full bg-action text-[16px] hover:bg-action-strong">
        {pending ? "Илгээж байна…" : "Сэргээх хүсэлт илгээх"}
      </Button>
    </form>
  );
}
