import { isPortalRole } from "@eam/core";
import { formatDateTime, roleLabels } from "@eam/db";
import { Badge, Field, Input, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { withRole } from "@/lib/auth";
import { getAccounts } from "@/lib/data/system";
import { giveAccess, revokeSessions, updateAccount } from "../actions";
import { RoleFields } from "./role-fields";

export const metadata: Metadata = { title: "Хэрэглэгчид | Систем" };

export default function UsersPage() {
  return (
    <>
      <PageHeader
        title="Хэрэглэгчид"
        description="Эндээс эрх олгосон Gmail-ээр л ажилтнууд системд нэвтэрнэ. Хаасан данс бүх төхөөрөмжөөс гарна."
        actions={<SystemTabs active="users" />}
      />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-xl" />}>
        <Users />
      </Suspense>
    </>
  );
}

async function Users() {
  const [me, { accounts, teachers }] = await withRole(["engineer"], getAccounts());
  const free = teachers.filter((t) => !t.profile_id);
  return (
    <Panel
      title={`${accounts.length} данс`}
      actions={
        <DialogButton
          label="Ажилтанд эрх олгох"
          title="Ажилтанд эрх олгох"
          description="Энэ Gmail-ийн эзэн Google товчоор нэвтэрч, сонгосон эрхийнхээ хэсэгт орно."
          size="md"
        >
          <ActionForm action={giveAccess} submitLabel="Эрх олгох">
            <Field label="Gmail хаяг" htmlFor="email">
              <Input id="email" name="email" type="email" required autoComplete="off" maxLength={200} />
            </Field>
            <Field label="Овог нэр" htmlFor="full_name">
              <Input id="full_name" name="full_name" required autoComplete="off" maxLength={120} />
            </Field>
            <RoleFields id="new" role="teacher" teachers={free} />
          </ActionForm>
        </DialogButton>
      }
      bodyClassName="p-0"
    >
      <Table>
        <THead>
          <TR>
            <TH>Хэрэглэгч</TH>
            <TH>Эрх</TH>
            <TH>Төлөв</TH>
            <TH>Сүүлд нэвтэрсэн</TH>
            <TH />
          </TR>
        </THead>
        <TBody>
          {accounts.map((a) => {
            const teacher = teachers.find((t) => t.profile_id === a.id);
            return (
              <TR key={a.id} className={a.is_active ? "" : "opacity-60"}>
                <TD>
                  <span className="font-medium">{a.full_name || "Нэргүй"}</span>
                  {a.id === me.id ? (
                    <Badge tone="green" className="ml-2">
                      Та
                    </Badge>
                  ) : null}
                  <span className="block text-xs text-ink-muted">{a.email}</span>
                </TD>
                <TD>
                  {roleLabels[a.role]}
                  {a.role === "teacher" ? <span className="block text-xs text-ink-muted">{teacher?.full_name ?? "Багшийн бүртгэлгүй"}</span> : null}
                </TD>
                <TD>
                  <span className="flex flex-wrap gap-1">
                    {a.is_active ? <Badge tone="green">Идэвхтэй</Badge> : <Badge>Идэвхгүй</Badge>}
                    {a.banned ? <Badge tone="red">Хаалттай</Badge> : null}
                  </span>
                </TD>
                <TD className="tabular text-[13px]">{formatDateTime(a.last_sign_in_at)}</TD>
                <TD className="text-right">
                  {a.id !== me.id && a.role !== "engineer" ? (
                    <DialogButton label="Засах" title={a.full_name || a.email || "Хэрэглэгч"} description={a.email ?? undefined} variant="link" size="sm">
                      <div className="flex flex-col gap-6">
                        <ActionForm action={updateAccount.bind(null, a.id)} submitLabel="Хадгалах">
                          {isPortalRole(a.role) ? (
                            <p className="text-[14px] text-ink-muted">Порталын данс: эрх нь {roleLabels[a.role]} хэвээр.</p>
                          ) : (
                            <RoleFields id={a.id} role={a.role} teacherId={teacher?.id} teachers={teacher ? [teacher, ...free] : free} />
                          )}
                          <label className="flex items-center gap-2 text-[14px]">
                            <input type="checkbox" name="is_active" defaultChecked={a.is_active && !a.banned} className="size-4 accent-accent" />
                            Идэвхтэй. Унтраавал бүх төхөөрөмж дээрх нэвтрэлт нь хаагдана.
                          </label>
                        </ActionForm>
                        <div className="border-t border-line pt-4">
                          <ActionForm action={revokeSessions.bind(null, a.id)} submitLabel="Бүх нэвтрэлтийг цуцлах" submitVariant="secondary" stayOpen>
                            <p className="text-[13px] text-ink-muted">Эрхийг өөрчлөхгүй, зөвхөн дахин нэвтрэхийг шаардана.</p>
                          </ActionForm>
                        </div>
                      </div>
                    </DialogButton>
                  ) : null}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </Panel>
  );
}
