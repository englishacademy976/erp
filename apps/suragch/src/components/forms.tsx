"use client";

import { Button, cn, Field, focusRing, Input, Textarea } from "@eam/ui";
import { useActionState, useState } from "react";
import type { FormState } from "@/lib/form";
import { AVATARS } from "./visuals";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

export function FormStatus({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-[13px] text-negative">
        {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p role="status" className="rounded-lg bg-positive-soft px-3 py-2 text-[13px] text-positive">
        {state.message}
      </p>
    );
  }
  return null;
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
    <form action={formAction} className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-ink">Дүрээ сонгоорой</legend>
        <input type="hidden" name="avatar" value={avatar} />
        <div className="grid grid-cols-5 gap-2 sm:max-w-md">
          {Object.entries(AVATARS).map(([key, a]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAvatar(key)}
              aria-pressed={avatar === key}
              aria-label={a.label}
              className={cn(
                "grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 text-3xl transition-colors",
                focusRing,
                avatar === key ? "border-accent bg-accent-soft" : "border-transparent bg-sunken hover:bg-accent-soft",
              )}
            >
              {a.emoji}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Хоч" htmlFor="nickname" hint="Ангийн XP жагсаалтад энэ нэр харагдана">
          <Input id="nickname" name="nickname" required maxLength={40} defaultValue={defaults.nickname ?? ""} />
        </Field>
        <Field label="Миний зорилго" htmlFor="goal" hint="Жишээ нь: IELTS 7.0 авч гадаадад сурах">
          <Input id="goal" name="goal" required maxLength={200} defaultValue={defaults.goal ?? ""} />
        </Field>
      </div>
      <Field label="Сонирхол" htmlFor="interests" hint="Таслалаар тусгаарлана: хөгжим, спорт, кино">
        <Input id="interests" name="interests" maxLength={300} defaultValue={(defaults.interests ?? []).join(", ")} />
      </Field>
      <Field label="Өөрийн тухай" htmlFor="bio">
        <Textarea id="bio" name="bio" maxLength={300} rows={3} defaultValue={defaults.bio ?? ""} />
      </Field>
      <label id="privacy" className="flex scroll-mt-32 items-start gap-3 rounded-xl border border-line p-3 text-[14px]">
        <input type="checkbox" name="leaderboard_opt_in" defaultChecked={defaults.leaderboard_opt_in ?? true} className="mt-0.5 size-4 accent-accent" />
        <span>
          <span className="block font-medium text-ink">Ангийн XP жагсаалтад харагдах</span>
          <span className="block text-[13px] text-ink-muted">Унтраавал ангийнхан таныг жагсаалтаас харахгүй. Та өөрийн байраа харсаар байна.</span>
        </span>
      </label>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:self-start">
        {pending ? "Хадгалж байна…" : submitLabel}
      </Button>
    </form>
  );
}
