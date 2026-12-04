import { Field, Input } from "@eam/ui";
import { giveAccess } from "@/app/(staff)/system/actions";
import { RoleFields } from "@/app/(staff)/system/users/role-fields";
import { ActionForm } from "@/components/action-form";
import { withRole } from "@/lib/auth";
import { getAccounts } from "@/lib/data/system";

/** The form that lets a staff member in by their Gmail, on its own page and in its dialog. `?teacher=<id>` fills in a teacher. */
export async function NewAccessView({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const [, { teachers }] = await withRole(["engineer"], getAccounts());
  const { teacher } = await searchParams;
  const free = teachers.filter((t) => !t.profile_id);
  const chosen = free.find((t) => t.id === teacher);
  return (
    <ActionForm key={chosen?.id} action={giveAccess} submitLabel="Эрх олгох" className="gap-5">
      <Field label="Gmail" htmlFor="email" hint="Энэ хаягийн эзэн «Google-ээр нэвтрэх» дарж орно. Нууц үг хэрэггүй.">
        <Input id="email" name="email" type="email" required autoComplete="off" maxLength={200} placeholder="ner@gmail.com" />
      </Field>
      <Field label="Овог нэр" htmlFor="full_name">
        <Input id="full_name" name="full_name" required autoComplete="off" maxLength={120} defaultValue={chosen?.full_name} />
      </Field>
      <RoleFields id="new" role="teacher" teacherId={chosen?.id} teachers={free} />
    </ActionForm>
  );
}
