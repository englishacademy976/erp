import { isEmployee } from "@eam/core";
import { roleLabels } from "@eam/db";
import { Badge, Field, Input, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { assignableRoles, canManageAccount, requireRole } from "@/lib/auth";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";
import { addBranch, addRoom, createStaffUser, updateProfile } from "./actions";

export const metadata: Metadata = { title: "Тохиргоо" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Тохиргоо" description="Ажилтны эрх, салбар, анги танхим. Зөвхөн админ харна." />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-[10px]" />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const me = await requireRole(["admin"]);
  const supabase = await createClient();
  const [profiles, teachers, branches, rooms] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at"),
    supabase.from("teachers").select("id, full_name, profile_id").eq("is_active", true).order("full_name"),
    supabase.from("branches").select("*").order("name"),
    supabase.from("rooms").select("*, branches(name)").order("name"),
  ]);
  const allTeachers = must(teachers);
  const teacherByProfile = new Map(allTeachers.filter((t) => t.profile_id).map((t) => [t.profile_id, t.full_name]));
  const unlinked = allTeachers.filter((t) => !t.profile_id);
  // Staff accounts only: portal accounts are managed from each student's page, the engineer's from the technical console.
  const staff = must(profiles).filter((p) => isEmployee(p.role));
  const roleChoices = assignableRoles(me.role).map((role) => ({ value: role, label: roleLabels[role] }));

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Ажилтнууд"
        description="Эрхийн өөрчлөлт тухайн хүний дараагийн хуудас нээхэд шууд үйлчилнэ. Идэвхгүй болгосон хүн юу ч харахгүй."
        actions={
          <DialogButton
            label="Ажилтан нэмэх"
            title="Ажилтан нэмэх"
            description="Түр нууц үгтэй нэвтрэх эрх үүсгэнэ. Хүн анх нэвтрэхдээ өөрийн нууц үгийг заавал сонгоно."
            size="md"
          >
            <ActionForm action={createStaffUser} submitLabel="Эрх үүсгэх">
              <Field label="Овог нэр" htmlFor="full_name">
                <Input id="full_name" name="full_name" required maxLength={120} />
              </Field>
              <Field label="Имэйл" htmlFor="email">
                <Input id="email" name="email" type="email" required autoComplete="off" maxLength={200} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Эрх" htmlFor="role">
                  <Select id="role" name="role" defaultValue="teacher">
                    {roleChoices.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Багшийн бүртгэлтэй холбох" htmlFor="teacher_id" hint="Багш өөрийн анги, хуваарь, цагаа харна">
                  <Select id="teacher_id" name="teacher_id" defaultValue="">
                    <option value="">Холбохгүй</option>
                    {unlinked.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Түр нууц үг" htmlFor="password" hint="Дор хаяж 10 тэмдэгт, үсэг ба тоо. Биечлэн хүлээлгэж өгнө.">
                <Input id="password" name="password" type="text" required minLength={10} maxLength={128} autoComplete="new-password" />
              </Field>
            </ActionForm>
          </DialogButton>
        }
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Салбарууд"
          actions={
            <DialogButton label="Нэмэх" title="Салбар нэмэх" variant="link" size="sm">
              <ActionForm action={addBranch} submitLabel="Нэмэх">
                <Field label="Нэр" htmlFor="branch-name">
                  <Input id="branch-name" name="name" required />
                </Field>
                <Field label="Хаяг" htmlFor="branch-address">
                  <Input id="branch-address" name="address" />
                </Field>
                <Field label="Утас" htmlFor="branch-phone">
                  <Input id="branch-phone" name="phone" type="tel" />
                </Field>
              </ActionForm>
            </DialogButton>
          }
          bodyClassName="p-0"
        >
          <ul className="divide-y divide-line border-t border-line">
            {must(branches).map((b) => (
              <li key={b.id} className="px-6 py-3 text-[13px]">
                <span className="block text-[15px] font-medium text-ink">{b.name}</span>
                <span className="text-ink-muted">
                  {b.address}
                  {b.phone ? `, ${b.phone}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Анги танхимууд"
          actions={
            <DialogButton label="Нэмэх" title="Танхим нэмэх" variant="link" size="sm">
              <ActionForm action={addRoom} submitLabel="Нэмэх">
                <Field label="Салбар" htmlFor="room-branch">
                  <Select id="room-branch" name="branch_id" defaultValue={must(branches)[0]?.id}>
                    {must(branches).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Нэр" htmlFor="room-name">
                    <Input id="room-name" name="name" placeholder="ж: A-301" required />
                  </Field>
                  <Field label="Суудал" htmlFor="room-capacity">
                    <Input id="room-capacity" name="capacity" type="number" min={1} defaultValue={14} />
                  </Field>
                </div>
              </ActionForm>
            </DialogButton>
          }
          bodyClassName="p-0"
        >
          <ul className="grid divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-y-0">
            {must(rooms).map((r) => (
              <li key={r.id} className="flex justify-between border-line px-6 py-3 text-[14px] sm:border-b">
                <span>
                  <span className="font-medium text-ink">{r.name}</span>
                  <span className="ml-2 text-ink-muted">{r.branches?.name}</span>
                </span>
                <span className="tabular text-ink-muted">{r.capacity} суудал</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
