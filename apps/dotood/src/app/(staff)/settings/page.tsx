import { isEmployee } from "@eam/core";
import { roleLabels } from "@eam/db";
import { Badge, Field, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { assignableRoles, canManageAccount, requireRole } from "@/lib/auth";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";
import { updateProfile } from "./actions";

export const metadata: Metadata = { title: "Тохиргоо" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Тохиргоо" description="Ажилтны эрх. Зөвхөн админ харна." />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-[10px]" />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const me = await requireRole(["admin"]);
  const supabase = await createClient();
  const [profiles, teachers] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at"),
    supabase.from("teachers").select("id, full_name, profile_id").eq("is_active", true).order("full_name"),
  ]);
  const allTeachers = must(teachers);
  const teacherByProfile = new Map(allTeachers.filter((t) => t.profile_id).map((t) => [t.profile_id, t.full_name]));
  // Staff accounts only: portal accounts are managed from each student's page, the engineer's from the technical console.
  const staff = must(profiles).filter((p) => isEmployee(p.role));
  const roleChoices = assignableRoles(me.role).map((role) => ({ value: role, label: roleLabels[role] }));

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Ажилтнууд"
        description="Шинэ ажилтны Gmail-д нэвтрэх эрхийг системийн инженер олгоно. Эрхийн өөрчлөлт дараагийн хуудас нээхэд шууд үйлчилнэ."
        bodyClassName="p-0"
      >
        <Table>
          <THead>
            <TR>
              <TH>Ажилтан</TH>
              <TH>Эрх</TH>
              <TH>Багшийн бүртгэл</TH>
              <TH>Төлөв</TH>
              <TH />
            </TR>
          </THead>
          <TBody>
            {staff.map((p) => (
              <TR key={p.id}>
                <TD>
                  <span className="font-medium">{p.full_name || "Нэргүй"}</span>
                  {p.id === me.id ? (
                    <Badge tone="green" className="ml-2">
                      Та
                    </Badge>
                  ) : null}
                  <span className="block text-xs text-ink-muted">{p.email}</span>
                </TD>
                <TD>{roleLabels[p.role]}</TD>
                <TD className="text-ink-muted">{teacherByProfile.get(p.id) ?? "—"}</TD>
                <TD>{p.is_active ? <Badge tone="green">Идэвхтэй</Badge> : <Badge>Идэвхгүй</Badge>}</TD>
                <TD className="text-right">
                  {p.id !== me.id && canManageAccount(me.role, p.role) ? (
                    <DialogButton label="Засах" title={p.full_name || p.email || "Ажилтан"} description={p.email ?? undefined} variant="link" size="sm">
                      <ActionForm action={updateProfile.bind(null, p.id)} submitLabel="Хадгалах">
                        <Field label="Эрх" htmlFor={`role-${p.id}`}>
                          <Select id={`role-${p.id}`} name="role" defaultValue={p.role}>
                            {roleChoices.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <label className="flex items-center gap-2 text-[14px]">
                          <input type="checkbox" name="is_active" defaultChecked={p.is_active} className="size-4 accent-accent" />
                          Идэвхтэй (системд нэвтэрч ажиллана). Идэвхгүй болгоход бүх төхөөрөмж дээрх нэвтрэлт нь хаагдана.
                        </label>
                      </ActionForm>
                    </DialogButton>
                  ) : null}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>
    </div>
  );
}
