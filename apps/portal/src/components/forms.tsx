"use client";

import { Button, Field, Input, Textarea } from "@eam/ui";
import { cn } from "@eam/ui";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/(portal)/me/actions";
import { AVATARS } from "./visuals";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

function Status({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-md bg-negative-soft px-3 py-2 text-[13px] text-negative">
        {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p role="status" className="rounded-md bg-positive-soft px-3 py-2 text-[13px] text-positive">
        {state.message}
      </p>
    );
  }
  return null;
}

export function PasswordForm({ action, submitLabel = "Нууц үг хадгалах" }: { action: Action; submitLabel?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Шинэ нууц үг" htmlFor="password" hint="Дор хаяж 8 тэмдэгт, үсэг ба тоо">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <Field label="Дахин оруулах" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <Status state={state} />
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Хадгалж байна…" : submitLabel}
      </Button>
    </form>
  );
}

export type ProfileDefaults = {
  nickname: string | null;
  avatar: string | null;
  goal: string | null;
  interests: string[] | null;
  bio: string | null;
  leaderboard_opt_in: boolean | null;
};

export function ProfileForm({ action, defaults, submitLabel = "Хадгалах" }: { action: Action; defaults: ProfileDefaults; submitLabel?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [avatar, setAvatar] = useState(defaults.avatar ?? "owl");
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-[14px] font-medium text-ink">Дүрээ сонго</legend>
        <input type="hidden" name="avatar" value={avatar} />
        <div className="grid grid-cols-5 gap-2">
          {Object.entries(AVATARS).map(([key, a]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAvatar(key)}
              aria-pressed={avatar === key}
              aria-label={a.label}
              className={cn(
                "grid aspect-square place-items-center rounded-2xl border text-3xl transition-colors",
                avatar === key ? "border-accent bg-accent-soft" : "border-line bg-surface hover:bg-sunken",
              )}
            >
              {a.emoji}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Хоч" htmlFor="nickname" hint="Ангийн жагсаалтад энэ нэр харагдана">
        <Input id="nickname" name="nickname" required maxLength={40} defaultValue={defaults.nickname ?? ""} />
      </Field>
      <Field label="Миний зорилго" htmlFor="goal" hint="ж: IELTS 7.0 авах, гадаадад сурах">
        <Input id="goal" name="goal" required maxLength={200} defaultValue={defaults.goal ?? ""} />
      </Field>
      <Field label="Сонирхол" htmlFor="interests" hint="Таслалаар тусгаарла: хөгжим, спорт, кино">
        <Input id="interests" name="interests" maxLength={300} defaultValue={(defaults.interests ?? []).join(", ")} />
      </Field>
      <Field label="Өөрийн тухай" htmlFor="bio">
        <Textarea id="bio" name="bio" maxLength={300} rows={3} defaultValue={defaults.bio ?? ""} />
      </Field>
      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" name="leaderboard_opt_in" defaultChecked={defaults.leaderboard_opt_in ?? true} className="size-4 accent-accent" />
        Ангийн XP жагсаалтад харагдах
      </label>
      <Status state={state} />
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Хадгалж байна…" : submitLabel}
      </Button>
    </form>
  );
}
