"use client";

import { Button, Field, Input, Textarea } from "@eam/ui";
import { Send } from "lucide-react";
import { useActionState, useState } from "react";
import { FormStatus } from "@/components/forms";
import { submitHomework } from "./actions";

const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** The answer box with a live word count (IELTS writing tasks ask for at least 150 or 250 words) and a link field. */
export function SubmitForm({
  id,
  answer,
  link,
  submitted,
  wantsWords,
}: {
  id: string;
  answer: string | null;
  link: string | null;
  submitted: boolean;
  wantsWords: boolean;
}) {
  const [state, action, pending] = useActionState(submitHomework, {});
  const [text, setText] = useState(answer ?? "");
  const words = countWords(text);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Field
        label="Хариулт"
        htmlFor="answer"
        hint={
          <span className="tabular flex justify-between gap-3">
            <span>Бичгийн даалгаврыг энд бичнэ үү.</span>
            {wantsWords || words > 0 ? <span className="shrink-0 font-medium text-ink">{words} үг</span> : null}
          </span>
        }
      >
        <Textarea id="answer" name="answer" rows={wantsWords ? 12 : 6} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Field label="Холбоос" htmlFor="link" hint="Google Docs, Drive дээрх бичлэг гэх мэт. https:// -ээр эхэлнэ.">
        <Input id="link" name="link" type="url" inputMode="url" maxLength={500} placeholder="https://" defaultValue={link ?? ""} />
      </Field>
      <FormStatus state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Send aria-hidden />
          {pending ? "Илгээж байна…" : submitted ? "Дахин илгээх" : "Илгээх"}
        </Button>
        {submitted ? <p className="text-[13px] text-ink-muted">Багш дүгнэх хүртэл хариултаа засаж болно.</p> : null}
      </div>
    </form>
  );
}
