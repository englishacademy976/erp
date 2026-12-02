import { employmentLabels, options, programLabels, type Tables } from "@eam/db";
import { Field, Input, Select } from "@eam/ui";

/** Teacher form fields, shared by "new" and the edit panel. */
export function TeacherFields({ teacher = {}, branches }: { teacher?: Partial<Tables<"teachers">>; branches: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      <Field label="Овог нэр" htmlFor="full_name" hint="Хуваарь дээр харагдах нэр, ж: Б. Анужин">
        <Input id="full_name" name="full_name" required defaultValue={teacher.full_name ?? ""} />
      </Field>
      <Field label="Утас" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" defaultValue={teacher.phone ?? ""} />
      </Field>
      <Field label="Имэйл" htmlFor="email">
        <Input id="email" name="email" type="email" defaultValue={teacher.email ?? ""} />
      </Field>
      <Field label="Салбар" htmlFor="branch_id">
        <Select id="branch_id" name="branch_id" defaultValue={teacher.branch_id ?? branches[0]?.id}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Цагийн хөлс (₮)" htmlFor="hourly_rate">
        <Input id="hourly_rate" name="hourly_rate" type="number" min={0} step={1} required defaultValue={teacher.hourly_rate ?? 35000} />
      </Field>
      <Field label="Ажлын төрөл" htmlFor="employment">
        <Select id="employment" name="employment" defaultValue={teacher.employment ?? "part_time"}>
          {options(employmentLabels).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Ажилд орсон" htmlFor="hired_on">
        <Input id="hired_on" name="hired_on" type="date" defaultValue={teacher.hired_on ?? ""} />
      </Field>
      <Field label="Хуваарийн өнгө" htmlFor="color">
        <Input id="color" name="color" type="color" defaultValue={teacher.color ?? "#2563eb"} className="h-9 w-20 p-1" />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-[13px] font-medium text-ink">Заадаг хөтөлбөр</legend>
        <div className="flex flex-wrap gap-2">
          {options(programLabels).map((o) => (
            <label
              key={o.value}
              className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-line-strong px-3 text-sm has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent"
            >
              <input type="checkbox" name="specialties" value={o.value} defaultChecked={teacher.specialties?.includes(o.value)} className="accent-accent" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="is_active" defaultChecked={teacher.is_active ?? true} className="size-4 accent-accent" />
        Идэвхтэй (хуваарь, тайланд харагдана)
      </label>
    </div>
  );
}
