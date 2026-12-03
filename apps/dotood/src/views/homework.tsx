import { addDays, formatTime, homeworkSkillLabels, options, ubDate, ubToday, type Enums } from "@eam/db";
import { chipClasses, cn, EmptyState, Field, Input, Label, Textarea } from "@eam/ui";
import { createHomework, updateHomework } from "@/app/(staff)/teacher/homework/actions";
import { ActionForm } from "@/components/action-form";
import { withRole } from "@/lib/auth";
import { getNextLessons, getTeacherClasses } from "@/lib/data/teaching";
import { whenLabel } from "@/lib/when";

type Homework = {
  id: string;
  title: string;
  skill: Enums<"homework_skill">;
  instructions: string | null;
  resource_url: string | null;
  max_score: number | null;
  due_at: string;
};

/** What the homework is: shared by the new and edit forms. */
function Details({ homework }: { homework?: Homework }) {
  return (
    <>
      <Field label="Даалгаврын нэр" htmlFor="title">
        <Input
          id="title"
          name="title"
          required
          minLength={2}
          maxLength={160}
          defaultValue={homework?.title}
          placeholder="ж: Writing Task 2, боловсролын сэдэв"
        />
      </Field>
      <fieldset className="flex flex-col gap-1.5">
        <Label>Төрөл</Label>
        <div className="flex flex-wrap gap-2">
          {options(homeworkSkillLabels).map((o) => (
            <label key={o.value} className={chipClasses}>
              <input type="radio" name="skill" value={o.value} defaultChecked={o.value === (homework?.skill ?? "writing")} className="sr-only" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Заавар" htmlFor="instructions">
        <Textarea
          id="instructions"
          name="instructions"
          rows={4}
          maxLength={4000}
          defaultValue={homework?.instructions ?? ""}
          placeholder="Юу хийх, хэдэн үг, аль хуудас…"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <Field label="Материалын холбоос (заавал биш)" htmlFor="resource_url">
          <Input id="resource_url" name="resource_url" type="url" maxLength={500} defaultValue={homework?.resource_url ?? ""} placeholder="https://…" />
        </Field>
        <Field label="Дээд оноо" htmlFor="max_score">
          <Input id="max_score" name="max_score" type="number" min={1} max={1000} step="0.5" defaultValue={homework?.max_score ?? ""} placeholder="ж: 9" />
        </Field>
      </div>
    </>
  );
}

function Deadline({ date, time }: { date: string; time: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
      <Input type="date" name="due_date" aria-label="Дуусах өдөр" defaultValue={date} />
      <Input type="time" name="due_time" aria-label="Дуусах цаг" defaultValue={time} />
    </div>
  );
}

/** Sets homework for one or several classes at once. `classId`: ticked from the start. */
export async function NewHomeworkView({ classId }: { classId?: string }) {
  const [, all] = await withRole(["teacher"], getTeacherClasses());
  const classes = all.filter((c) => c.is_own || c.id === classId);
  if (!classes.length) return <EmptyState title="Танд анги хуваарилаагүй байна">Сургалтын алба анги хуваарилсны дараа даалгавар өгнө.</EmptyState>;
  const next = await getNextLessons(classes.map((c) => c.id));
  const now = new Date().getTime();
  const only = classes.length === 1 ? classes[0].id : classId;

  return (
    <ActionForm action={createHomework} submitLabel="Даалгавар өгөх" pendingLabel="Өгч байна…" className="gap-5" resetOnSuccess>
      <fieldset className="flex flex-col gap-1.5">
        <Label>Аль ангид</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {classes.map((c) => (
            <label
              key={c.id}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border border-line-strong px-4 py-3 transition-colors hover:bg-paper",
                "has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent",
              )}
            >
              <input type="checkbox" name="classes" value={c.id} defaultChecked={c.id === only} className="size-4 shrink-0 accent-accent" />
              <span className="min-w-0 leading-tight">
                <span className="tabular block truncate text-[14px] font-semibold">{c.code}</span>
                <span className="block truncate text-[12px] text-ink-muted">
                  {next.has(c.id) ? `Дараагийн хичээл: ${whenLabel(next.get(c.id)!, now)}` : "Товлосон хичээл алга"}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Details />
      <fieldset className="group/due flex flex-col gap-1.5">
        <Label>Дуусах хугацаа</Label>
        <div className="flex flex-wrap gap-2">
          <label className={chipClasses}>
            <input type="radio" name="due" value="next" defaultChecked className="sr-only" />
            Дараагийн хичээл хүртэл
          </label>
          <label className={chipClasses}>
            <input type="radio" name="due" value="date" className="sr-only" />
            Өдөр сонгох
          </label>
        </div>
        <div className="mt-1 hidden max-w-sm group-has-[[value=date]:checked]/due:block">
          <Deadline date={addDays(ubToday(), 3)} time="20:00" />
        </div>
      </fieldset>
    </ActionForm>
  );
}

export function EditHomeworkForm({ homework }: { homework: Homework }) {
  return (
    <ActionForm action={updateHomework.bind(null, homework.id)} submitLabel="Хадгалах">
      <Details homework={homework} />
      <fieldset className="flex flex-col gap-1.5">
        <Label>Дуусах хугацаа</Label>
        <Deadline date={ubDate(homework.due_at)} time={formatTime(homework.due_at)} />
      </fieldset>
    </ActionForm>
  );
}
