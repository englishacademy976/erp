"use client";

import { cn } from "@eam/ui";
import { ArrowRight, CircleCheck, GraduationCap, LoaderCircle, Phone, Puzzle } from "lucide-react";
import { startTransition, useActionState, useState, type SubmitEvent } from "react";
import { register, type RegisterState } from "@/app/actions";
import { ACADEMY, COURSES, type CourseKey } from "@/lib/academy";

const ring = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-action/25";
const input = cn(
  "h-14 w-full rounded-2xl border border-line-strong bg-surface px-4 text-[17px] text-ink placeholder:text-ink-faint",
  "focus:border-action transition-colors hover:border-ink-faint",
  ring,
);

/** Name, phone and what to study. On success a thank-you takes its place; a refused field keeps what was typed and says why. */
export function RegisterForm() {
  const [state, send, pending] = useActionState<RegisterState, FormData>(register, {});
  const [course, setCourse] = useState<CourseKey>("ielts");
  const [again, setAgain] = useState<RegisterState | null>(null);

  if (state.ok && state !== again) {
    return (
      <div className="flex flex-col items-center py-6 text-center" role="status">
        <span className="grid size-20 place-items-center rounded-full bg-positive-soft text-positive">
          <CircleCheck className="size-11" strokeWidth={1.8} aria-hidden />
        </span>
        <h2 className="mt-6 text-[26px] font-semibold tracking-[-0.02em] text-ink">Баярлалаа{state.firstName ? `, ${state.firstName}` : ""}!</h2>
        <p className="mt-3 max-w-sm text-[16px] leading-relaxed text-ink-muted">
          Бүртгэлийг тань хүлээн авлаа.{" "}
          {state.phone ? (
            <>
              Манай ажилтан <b className="font-semibold whitespace-nowrap text-ink">{state.phone}</b> дугаар руу тань удахгүй залгана.
            </>
          ) : (
            "Манай ажилтан удахгүй холбогдоно."
          )}
        </p>
        <a
          href={`tel:${ACADEMY.phone.replace(/\D/g, "")}`}
          className={cn("text-action hover:bg-action/8 mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-medium", ring)}
        >
          <Phone className="size-4" aria-hidden />
          Асуух зүйл байвал {ACADEMY.phone}
        </a>
        <button type="button" onClick={() => setAgain(state)} className={cn("mt-2 rounded-full px-4 py-2 text-[14px] text-ink-muted hover:text-ink", ring)}>
          Өөр хүнийг бүртгэх
        </button>
      </div>
    );
  }

  // React empties a form after its action, even a refused one: submitting by hand keeps what was typed until it succeeds.
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => send(data));
  }
  const wrong = (field: RegisterState["field"]) => state.error && state.field === field && state !== again;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Labelled label="Овог" htmlFor="last" error={wrong("last") ? state.error : undefined}>
          <input
            id="last"
            name="last"
            autoComplete="family-name"
            maxLength={60}
            required
            placeholder="Батболд"
            className={input}
            aria-invalid={wrong("last") || undefined}
          />
        </Labelled>
        <Labelled label="Нэр" htmlFor="first" error={wrong("first") ? state.error : undefined}>
          <input
            id="first"
            name="first"
            autoComplete="given-name"
            maxLength={60}
            required
            placeholder="Номин"
            className={input}
            aria-invalid={wrong("first") || undefined}
          />
        </Labelled>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Labelled label="Утасны дугаар 1" htmlFor="phone" error={wrong("phone") ? state.error : undefined}>
          <PhoneInput id="phone" required placeholder="9911 2233" invalid={wrong("phone")} />
        </Labelled>
        <Labelled label="Утасны дугаар 2" htmlFor="phone2" error={wrong("phone2") ? state.error : undefined}>
          <PhoneInput id="phone2" placeholder="Заавал биш" invalid={wrong("phone2")} />
        </Labelled>
      </div>

      <fieldset>
        <legend className="mb-2 text-[15px] font-medium text-ink">Суралцах чиглэл</legend>
        <div className="grid gap-3">
          {(Object.keys(COURSES) as CourseKey[]).map((key) => {
            const Icon = key === "ielts" ? GraduationCap : Puzzle;
            const on = course === key;
            return (
              <label
                key={key}
                className={cn(
                  "has-focus-visible:ring-action/25 flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition-colors has-focus-visible:ring-4",
                  on ? "border-action bg-action/6" : "border-line hover:border-line-strong",
                )}
              >
                <input type="radio" name="course" value={key} checked={on} onChange={() => setCourse(key)} className="sr-only" />
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl", on ? "bg-action text-white" : "bg-sunken text-ink-muted")}>
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold text-ink">{COURSES[key].title}</span>
                  <span className="block text-[14px] text-ink-muted">{COURSES[key].note}</span>
                </span>
                <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", on ? "border-action" : "border-line-strong")}>
                  {on ? <span className="bg-action size-3 rounded-full" /> : null}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Only bots fill this in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.error && !state.field && state !== again ? (
        <p role="alert" className="rounded-2xl bg-negative-soft px-4 py-3 text-[15px] text-negative">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className={cn(
          "bg-action mt-1 inline-flex h-14 items-center justify-center gap-2 rounded-full text-[17px] font-semibold text-white",
          "hover:bg-action-strong shadow-[0_10px_24px_-10px_var(--color-action)] transition-colors disabled:opacity-70",
          ring,
        )}
      >
        {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
        {pending ? "Илгээж байна…" : "Бүртгүүлэх"}
        {pending ? null : <ArrowRight className="size-5" aria-hidden />}
      </button>
      <p className="text-center text-[13px] leading-relaxed text-ink-muted">Мэдээллийг тань зөвхөн элсэлтэд ашиглана. Бид залгаж анги, цагийг тань тохирно.</p>
    </form>
  );
}

/** A Mongolian number: +976 in front, digits on a phone's keypad. */
function PhoneInput({ id, required, placeholder, invalid }: { id: string; required?: boolean; placeholder: string; invalid?: boolean | "" | undefined }) {
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[17px] text-ink-muted">
        +976
      </span>
      <input
        id={id}
        name={id}
        type="tel"
        inputMode="numeric"
        autoComplete={required ? "tel-national" : "off"}
        maxLength={16}
        required={required}
        placeholder={placeholder}
        className={cn(input, "pl-[4.25rem] tracking-wide")}
        aria-invalid={invalid || undefined}
      />
    </span>
  );
}

function Labelled({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-[15px] font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-2 text-[14px] text-negative">
          {error}
        </p>
      ) : null}
    </div>
  );
}
