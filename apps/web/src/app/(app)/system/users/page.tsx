import { EMPLOYEE_ROLES, isPortalRole } from "@eam/core";
import { formatDateTime, roleLabels } from "@eam/db";
import { Badge, Field, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { requireRole } from "@/lib/auth";
import { getAccounts } from "@/lib/data/system";
import { revokeSessions, updateAccount } from "../actions";

export const metadata: Metadata = { title: "Хэрэглэгчид | Систем" };

export default function UsersPage() {
  return (
    <>
      <PageHeader
        title="Хэрэглэгчид"
        description="Бүх данс: эрх, төлөв, сүүлд нэвтэрсэн. Хаасан данс бүх төхөөрөмжөөс гарна."
        actions={<SystemTabs active="users" />}
      />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-xl" />}>
        <Users />
      </Suspense>
    </>
  );
}

async function Users() {
  const [me, accounts] = await Promise.all([requireRole(["engineer"]), getAccounts()]);
  return (
    <Panel bodyClassName="p-0" description={`${accounts.length} данс`}>
      <Table>
        <THead>
          <TR>
            <TH>Хэрэглэгч</TH>
            <TH>Эрх</TH>
            <TH>Төлөв</TH>
            <TH>Нэвтрэх арга</TH>
            <TH>Сүүлд нэвтэрсэн</TH>
            <TH />
          </TR>
        </THead>
        <TBody>
          {accounts.map((a) => (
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
              <TD>{roleLabels[a.role]}</TD>
              <TD>
                <span className="flex flex-wrap gap-1">
                  {a.is_active ? <Badge tone="green">Идэвхтэй</Badge> : <Badge>Идэвхгүй</Badge>}
                  {a.banned ? <Badge tone="red">Хаалттай</Badge> : null}
                  {a.temporary_password ? <Badge tone="amber">Түр нууц үг</Badge> : null}
                </span>
              </TD>
              <TD className="text-[13px] text-ink-muted">{a.providers.join(", ") || "—"}</TD>
              <TD className="tabular text-[13px]">{formatDateTime(a.last_sign_in_at)}</TD>
              <TD className="text-right">
                {a.id !== me.id && a.role !== "engineer" ? (
                  <DialogButton label="Засах" title={a.full_name || a.email || "Хэрэглэгч"} description={a.email ?? undefined} variant="link" size="sm">
                    <div className="flex flex-col gap-6">
                      <ActionForm action={updateAccount.bind(null, a.id)} submitLabel="Хадгалах">
                        {isPortalRole(a.role) ? (
                          <p className="text-[14px] text-ink-muted">Порталын данс: эрх нь {roleLabels[a.role]} хэвээр.</p>
                        ) : (
                          <Field label="Эрх" htmlFor={`role-${a.id}`}>
                            <Select id={`role-${a.id}`} name="role" defaultValue={a.role}>
                              {EMPLOYEE_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {roleLabels[role]}
                                </option>
                              ))}
                            </Select>
                          </Field>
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
          ))}
        </TBody>
      </Table>
    </Panel>
  );
}
