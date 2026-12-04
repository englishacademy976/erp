import { expenseCategoryLabels, leadSourceLabels, options, programLabels, ubToday } from "@eam/db";
import { Field, Input, Select, Textarea } from "@eam/ui";
import { ActionForm } from "@/components/action-form";
import { ClassesForm } from "@/components/classes-form";
import { ADMISSIONS, isStaff, MANAGERS, requireRole, requireUser, withRole } from "@/lib/auth";
import { getGroupFormOptions, getSlots } from "@/lib/data/groups";
import { getBranches } from "@/lib/data/students";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";
import { addExpense } from "@/app/(staff)/finance/actions";
import { openClasses } from "@/app/(staff)/groups/actions";
import { createLead } from "@/app/(staff)/leads/actions";
import { createTask } from "@/app/(staff)/tasks/actions";

// The small "new …" forms. Each renders the same way on its own page and inside its dialog.

export async function NewGroupView() {
  const [, [{ courses, teachers, rooms, branches }, taken]] = await withRole(MANAGERS, Promise.all([getGroupFormOptions(), getSlots()]));
  return (
    <ClassesForm
      action={openClasses}
      today={ubToday()}
      courses={courses}
      teachers={teachers.map((t) => ({ id: t.id, name: t.full_name }))}
      rooms={rooms.map((r) => ({ id: r.id, name: r.branches?.name ? `${r.name} (${r.branches.name})` : r.name }))}
      branches={branches}
      taken={taken}
    />
  );
}

export async function NewLeadView() {
  await requireRole(ADMISSIONS);
  return (
    <ActionForm action={createLead} submitLabel="Нэмэх">
      <Field label="Овог нэр" htmlFor="full_name">
        <Input id="full_name" name="full_name" required autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Утас" htmlFor="phone">
          <Input id="phone" name="phone" type="tel" inputMode="tel" required />
        </Field>
        <Field label="Дараа холбогдох өдөр" htmlFor="next_follow_up">
          <Input id="next_follow_up" name="next_follow_up" type="date" defaultValue={ubToday()} />
        </Field>
        <Field label="Сонирхож буй хөтөлбөр" htmlFor="interest">
          <Select id="interest" name="interest" defaultValue="ielts">
            {options(programLabels).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Хаанаас мэдсэн" htmlFor="source">
          <Select id="source" name="source" defaultValue="facebook">
            {options(leadSourceLabels).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Тэмдэглэл" htmlFor="note">
        <Textarea id="note" name="note" className="min-h-16" />
      </Field>
    </ActionForm>
  );
}

export async function NewTaskView() {
  const user = await requireUser();
  let colleagues: { id: string; full_name: string }[] = [];
  if (isStaff(user.role)) {
    const supabase = await createClient();
    colleagues = must(await supabase.from("profiles").select("id, full_name").eq("is_active", true).neq("id", user.id).order("full_name"));
  }
  return (
    <ActionForm action={createTask} submitLabel="Нэмэх">
      <Field label="Юу хийх вэ" htmlFor="title">
        <Input id="title" name="title" required maxLength={300} autoFocus placeholder="Жишээ: Авлагатай суралцагчдад мэдэгдэл илгээх" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Хугацаа" htmlFor="due_date">
          <Input id="due_date" name="due_date" type="date" defaultValue={ubToday()} />
        </Field>
        {colleagues.length ? (
          <Field label="Хариуцах хүн" htmlFor="assigned_to">
            <Select id="assigned_to" name="assigned_to" defaultValue="">
              <option value="">Би өөрөө</option>
              {colleagues.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
    </ActionForm>
  );
}

export async function NewExpenseView() {
  const [, branches] = await withRole(["admin"], getBranches());
  return (
    <ActionForm action={addExpense} submitLabel="Бүртгэх">
      <Field label="Ангилал" htmlFor="category">
        <Select id="category" name="category" defaultValue="materials">
          {options(expenseCategoryLabels).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Дүн (₮)" htmlFor="amount">
          <Input id="amount" name="amount" type="number" min={1} step={1} required />
        </Field>
        <Field label="Огноо" htmlFor="spent_on">
          <Input id="spent_on" name="spent_on" type="date" required defaultValue={ubToday()} />
        </Field>
      </div>
      <Field label="Салбар" htmlFor="branch_id">
        <Select id="branch_id" name="branch_id" defaultValue="">
          <option value="">Нийтлэг</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Тайлбар" htmlFor="description">
        <Input id="description" name="description" />
      </Field>
    </ActionForm>
  );
}
