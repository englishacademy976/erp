"use client";

import { Button, cn, Field, Input, Textarea } from "@eam/ui";
import { Send } from "lucide-react";
import { useActionState, useState } from "react";
import { cardClasses } from "@/components/card";
import { FormStatus } from "@/components/forms";
import { REQUEST_KINDS, STUDENT_REQUEST_KINDS, type RequestKind } from "@/lib/requests";
import { createRequest } from "../actions";

/** Pick what the request is about (big tiles), then the dates that kind needs and the reason. */
export function RequestForm({ initialKind, today, earliestLeave }: { initialKind: RequestKind | null; today: string; earliestLeave: string }) {
  const [state, action, pending] = useActionState(createRequest, {});
  const [kind, setKind] = useState<RequestKind | null>(initialKind);
  // Controlled, so the reason survives an error (React resets uncontrolled fields after a form action).
  const [details, setDetails] = useState("");
  const meta = kind ? REQUEST_KINDS[kind] : null;

  return (
    <form action={action} className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-3 text-[15px] font-semibold text-ink">Юуны тухай хүсэлт вэ?</legend>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {STUDENT_REQUEST_KINDS.map((k) => {
            const { icon: Icon, title, description } = REQUEST_KINDS[k];
            return (
              <label
                key={k}
                className={cn(
                  "flex cursor-pointer items-start gap-3.5 rounded-[22px] border-2 p-4 transition-colors",
                  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                  kind === k ? "border-accent bg-accent-soft" : "border-transparent bg-card hover:bg-accent-soft",
                )}
              >
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-[16px]",
                    kind === k ? "bg-accent text-white" : "bg-accent-mid text-accent-ink",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink">{title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {meta ? (
        <div className={cn(cardClasses, "flex flex-col gap-4")}>
          {meta.dates !== "none" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={meta.fromLabel} htmlFor="from">
                <Input
                  id="from"
                  name="from"
                  type="date"
                  required
                  min={kind === "leave" ? earliestLeave : undefined}
                  defaultValue={kind === "makeup" ? "" : today}
                />
              </Field>
              {meta.dates === "range" || meta.dates === "from-optional-to" ? (
                <Field label={meta.toLabel} htmlFor="to">
                  <Input id="to" name="to" type="date" required={meta.dates === "range"} min={kind === "leave" ? earliestLeave : undefined} />
                </Field>
              ) : null}
            </div>
          ) : null}
          <Field label="Тайлбар" htmlFor="details">
            <Textarea
              id="details"
              name="details"
              rows={5}
              minLength={3}
              maxLength={2000}
              required
              placeholder={meta.placeholder}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </Field>
          <FormStatus state={state} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending}>
              <Send aria-hidden />
              {pending ? "Илгээж байна…" : "Хүсэлт илгээх"}
            </Button>
            <p className="text-[13px] text-ink-muted">Сургалтын алба шийдвэрлээд хариуг энд мэдэгдэнэ.</p>
          </div>
        </div>
      ) : null}
    </form>
  );
}
