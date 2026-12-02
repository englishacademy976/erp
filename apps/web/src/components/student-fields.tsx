import { leadSourceLabels, levelLabels, options, studentStatusLabels, type Tables } from "@eam/db";
import { Field, Input, Select, Textarea } from "@eam/ui";

type Student = Partial<Tables<"students">>;

/** The student form's fields. Used by both "new" and "edit"; wrap it in an ActionForm. */
export function StudentFields({ student = {}, branches }: { student?: Student; branches: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      <Field label="Овог" htmlFor="last_name">
        <Input id="last_name" name="last_name" required defaultValue={student.last_name ?? ""} autoComplete="family-name" />
      </Field>
      <Field label="Нэр" htmlFor="first_name">
        <Input id="first_name" name="first_name" required defaultValue={student.first_name ?? ""} autoComplete="given-name" />
      </Field>
      <Field label="Утас" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={student.phone ?? ""} placeholder="99112233" />
      </Field>
      <Field label="Имэйл" htmlFor="email">
        <Input id="email" name="email" type="email" defaultValue={student.email ?? ""} />
      </Field>
      <Field label="Асран хамгаалагч" htmlFor="guardian_name" hint="18 нас хүрээгүй бол">
        <Input id="guardian_name" name="guardian_name" defaultValue={student.guardian_name ?? ""} />
      </Field>
      <Field label="Асран хамгаалагчийн утас" htmlFor="guardian_phone">
        <Input id="guardian_phone" name="guardian_phone" type="tel" inputMode="tel" defaultValue={student.guardian_phone ?? ""} />
      </Field>
      <Field label="Төрсөн огноо" htmlFor="birth_date">
        <Input id="birth_date" name="birth_date" type="date" defaultValue={student.birth_date ?? ""} />
      </Field>
      <Field label="Англи хэлний түвшин" htmlFor="level" hint="Түвшин тогтоох шалгалтын дүнгээр">
        <Select id="level" name="level" defaultValue={student.level ?? ""}>
          <option value="">Тодорхойгүй</option>
          {options(levelLabels).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Зорилтот оноо" htmlFor="target_score" hint="IELTS 7.0, TOEFL 100, SAT 1450 гэх мэт">
        <Input id="target_score" name="target_score" type="number" step="0.5" min="0" defaultValue={student.target_score ?? ""} />
      </Field>
      <Field label="Төлөв" htmlFor="status">
        <Select id="status" name="status" defaultValue={student.status ?? "active"}>
          {options(studentStatusLabels).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Хаанаас мэдсэн" htmlFor="source">
        <Select id="source" name="source" defaultValue={student.source ?? ""}>
          <option value="">Тодорхойгүй</option>
          {options(leadSourceLabels).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Салбар" htmlFor="branch_id">
        <Select id="branch_id" name="branch_id" defaultValue={student.branch_id ?? branches[0]?.id ?? ""}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Тэмдэглэл" htmlFor="notes" className="sm:col-span-2">
        <Textarea id="notes" name="notes" defaultValue={student.notes ?? ""} />
      </Field>
    </div>
  );
}
