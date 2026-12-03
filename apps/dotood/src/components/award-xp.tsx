import { fullName } from "@eam/db";
import { cn, Field, Input, linkClasses, Select } from "@eam/ui";
import { awardXp } from "@/app/(staff)/groups/xp-actions";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";

/** "+ XP" next to a student: how many points and what for. The database limits it to their own students, 50 a day each. */
export function AwardXp({ studentId, person }: { studentId: string; person: { first_name: string; last_name: string } }) {
  return (
    <DialogButton
      label="+ XP"
      title={`XP өгөх: ${fullName(person)}`}
      description="Нэг удаад 20 хүртэл, нэг сурагчид өдөрт 50 хүртэл XP. Сурагч порталдаа шалтгааныг харна."
      size="sm"
      triggerClassName={cn(linkClasses, "cursor-pointer text-[13px] whitespace-nowrap")}
    >
      <ActionForm action={awardXp.bind(null, studentId)} submitLabel="XP өгөх">
        <Field label="Оноо" htmlFor={`xp-${studentId}`}>
          <Select id={`xp-${studentId}`} name="points" defaultValue="10">
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                +{n} XP
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Юуны төлөө" htmlFor={`xp-note-${studentId}`}>
          <Input id={`xp-note-${studentId}`} name="note" required minLength={2} maxLength={200} placeholder="ж: Ярианы дасгалд идэвхтэй оролцсон" />
        </Field>
      </ActionForm>
    </DialogButton>
  );
}
