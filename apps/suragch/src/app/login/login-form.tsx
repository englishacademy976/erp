"use client";

import { Button, Field, Input } from "@eam/ui";
import Link from "next/link";
import { useActionState } from "react";
import { PasswordInput } from "@/components/forms";
import { signIn, type SignInState } from "./actions";
import { GoogleButton } from "./google-button";

/** Why someone was sent back to this page (`?error=`). */
const REASONS = new Map([
  ["link", "Холбоосны хугацаа дууссан эсвэл ашиглагдсан байна. Сургалтын албанаас шинэ холбоос авна уу."],
  ["unregistered", "Энэ Gmail бүртгэлгүй байна. Сургалтын албанд хандана уу."],
  ["google", "Google-ээр нэвтэрч чадсангүй. Дахин оролдоно уу."],
]);

export function LoginForm({ next, reason }: { next?: string; reason?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  const error = state.error ?? (reason ? REASONS.get(reason) : undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Имэйл" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className="h-12 rounded-xl text-[16px]" />
      </Field>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="password" className="text-[13px] font-medium text-ink">
            Нууц үг
          </label>
          <Link href="/forgot-password" className="text-[13px] font-medium text-accent hover:underline">
            Нууц үгээ мартсан уу?
          </Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" required className="h-12 rounded-xl text-[16px]" />
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-[13px] text-negative">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="mt-2 h-12 w-full bg-action text-[16px] hover:bg-action-strong">
        {pending ? "Нэвтэрч байна…" : "Нэвтрэх"}
      </Button>
      <GoogleButton next={next} />
    </form>
  );
}
