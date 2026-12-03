"use client";

import { Button, Field, Input } from "@eam/ui";
import { useActionState } from "react";
import { FormStatus, PasswordInput } from "@/components/forms";
import { signUp, type SignUpState } from "./actions";

export function SignUpForm() {
  const [state, action, pending] = useActionState<SignUpState, FormData>(signUp, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Ангийн код" htmlFor="group" hint="Багш тань танхимд хэлж өгнө">
        <Input id="group" name="group" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} required defaultValue={state.group} />
      </Field>
      <Field label="Утасны дугаар" htmlFor="phone" hint="Сургалтын албанд бүртгүүлсэн дугаар">
        <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} required defaultValue={state.phone} />
      </Field>
      <Field label="Имэйл" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" maxLength={200} required defaultValue={state.email} />
      </Field>
      <Field label="Нууц үг" htmlFor="password" hint="Дор хаяж 8 тэмдэгт, үсэг ба тоо">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending} className="mt-1 h-11 w-full bg-action hover:bg-action-strong">
        {pending ? "Бүртгэж байна…" : "Бүртгүүлэх"}
      </Button>
    </form>
  );
}
