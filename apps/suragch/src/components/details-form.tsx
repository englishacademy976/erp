"use client";

import { Button, cn, Field, Input, Select } from "@eam/ui";
import { startTransition, useActionState, type SubmitEvent } from "react";
import type { FormState } from "@/lib/form";
import { FormStatus } from "./forms";
import { PhoneInput } from "./phone-form";

const AGES = Array.from({ length: 55 }, (_, i) => i + 6);
const control = "h-12 text-[16px]";

/** Surname, name, phone, age and gender: what a student gives once, before their first look at the class. The phone can change later. */
export function DetailsForm({
  action,
  lastName,
  firstName,
  phone,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  lastName: string;
  firstName: string;
  phone: string | null;
}) {
  const [state, save, pending] = useActionState(action, {});
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); // React would empty the form after a refused save
    const data = new FormData(event.currentTarget);
    startTransition(() => save(data));
  }
  return (
    <form action={save} onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Овог" htmlFor="last_name">
          <Input id="last_name" name="last_name" required maxLength={80} autoComplete="family-name" defaultValue={lastName} className={control} />
        </Field>
        <Field label="Нэр" htmlFor="first_name">
          <Input id="first_name" name="first_name" required maxLength={80} autoComplete="given-name" defaultValue={firstName} className={control} />
        </Field>
      </div>
      <Field label="Утасны дугаар" htmlFor="phone" hint="Сургалтын алба энэ дугаараар тантай холбогдоно.">
        <PhoneInput defaultValue={phone} />
      </Field>
      <Field label="Нас" htmlFor="age">
        <Select id="age" name="age" required defaultValue="" className={control}>
          <option value="" disabled>
            Сонгох
          </option>
          {AGES.map((age) => (
            <option key={age}>{age}</option>
          ))}
        </Select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink">Хүйс</legend>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["male", "Эрэгтэй"],
            ["female", "Эмэгтэй"],
          ].map(([value, label]) => (
            <label
              key={value}
              className={cn(
                "grid h-12 cursor-pointer place-items-center rounded-lg border border-line-strong text-[16px] text-ink transition-colors hover:bg-sunken",
                "has-checked:border-accent has-checked:bg-accent-soft has-checked:font-semibold has-checked:text-accent",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
              )}
            >
              <input type="radio" name="gender" value={value} required className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending} className="h-13 w-full bg-action text-[16px] font-semibold hover:bg-action-strong">
        {pending ? "Түр хүлээнэ үү…" : "Ангидаа орох"}
      </Button>
    </form>
  );
}
