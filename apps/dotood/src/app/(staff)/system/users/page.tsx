import { isPortalRole, type AppRole } from "@eam/core";
import { formatDateTime, roleLabels } from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, focusRing, linkClasses, Panel } from "@eam/ui";
import { ChevronDown, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getAccounts } from "@/lib/data/system";
import { param, type SearchParams } from "@/lib/data/util";
import { initials } from "@/lib/initials";
import { revokeSessions, updateAccount } from "../actions";
import { RoleFields } from "./role-fields";

export const metadata: Metadata = { title: "Нэвтрэх эрх | Систем" };

type Accounts = Awaited<ReturnType<typeof getAccounts>>;
type Account = Accounts["accounts"][number];

export default function UsersPage({ searchParams }: PageProps<"/system/users">) {
  return (
    <>
      <PageHeader
        title="Нэвтрэх эрх"
        description="Эндээс эрх олгосон Gmail-ээр л ажилтнууд системд нэвтэрнэ."
        actions={
          <Link href="/system/users/new" className={buttonClasses()}>
            <KeyRound aria-hidden />
            Эрх олгох
          </Link>
        }
      />
      <Suspense fallback={<BodySkeleton height={560} />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Users({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const q = param(await searchParams, "q")?.trim();
  const [me, { accounts, teachers }] = await withRole(["engineer"], getAccounts());
  const found = (...texts: (string | null)[]) => !q || texts.some((text) => text?.toLowerCase().includes(q.toLowerCase()));
  const listed = accounts.filter((a) => found(a.full_name, a.email));
  const staff = listed.filter((a) => !isPortalRole(a.role));
  const students = listed.filter((a) => isPortalRole(a.role));
  const waiting = teachers.filter((t) => !t.profile_id && found(t.full_name));
  const row = (a: Account) => <AccountRow key={a.id} account={a} mine={a.id === me.id} teachers={teachers} />;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        {q ? (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-ink-muted">
            <span>
              <strong className="font-semibold text-ink">{q}</strong>: {listed.length} данс олдлоо
            </span>
            <Link href="/system/users" className={cn(linkClasses, "underline")}>
              Бүгдийг харах
            </Link>
          </p>
        ) : null}
        <Panel title="Ажилтнууд" description={`${staff.length} данс`} bodyClassName="p-0">
          <ul className="divide-y divide-line border-t border-line">{staff.map(row)}</ul>
        </Panel>
        {students.length ? (
          <details open={Boolean(q)} className="group rounded-xl border border-line bg-surface shadow-(--shadow-card)">
            <summary className={cn("flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-6 py-5", focusRing)}>
              <span>
                <span className="block text-[17px] font-semibold tracking-[-0.01em] text-ink">Сурагчид</span>
                <span className="mt-0.5 block text-[13px] text-ink-muted">{students.length} данс. Gmail-ийг нь сургалтын алба бүртгэнэ.</span>
              </span>
              <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-line border-t border-line">{students.map(row)}</ul>
          </details>
        ) : null}
      </div>
      <Panel title="Эрх аваагүй багш" description={`${waiting.length} багш`} bodyClassName="p-0">
        {waiting.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {waiting.map((t) => (
              <li key={t.id} className="flex items-center gap-4 px-6 py-3">
                <Avatar name={t.full_name} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{t.full_name}</span>
                <Link href={`/system/users/new?teacher=${t.id}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                  Эрх олгох
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={q ? "Ийм нэртэй багш алга" : "Бүх багш эрхтэй"} className="py-10" />
        )}
      </Panel>
    </div>
  );
}

function AccountRow({ account: a, mine, teachers }: { account: Account; mine: boolean; teachers: Accounts["teachers"] }) {
  const open = a.is_active && !a.banned;
  const name = a.full_name || "Нэргүй";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-6 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_144px_112px_68px]">
      <Avatar name={name} active={open} />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-semibold text-ink">
          {name}
          {mine ? <span className="font-normal text-ink-muted"> (та)</span> : null}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-ink-muted">{a.email}</span>
        <span className="mt-1 block text-[12px] text-ink-muted sm:hidden">
          {roleLabels[a.role]}
          {open ? "" : ", хаалттай"}
        </span>
      </span>
      <span className="flex flex-col items-start gap-1 max-sm:hidden">
        <span className="text-[13px] font-medium text-ink">{roleLabels[a.role]}</span>
        {open ? null : <Badge tone="red">Хаалттай</Badge>}
      </span>
      <span className="tabular text-[12px] text-ink-muted max-sm:hidden">{a.last_sign_in_at ? formatDateTime(a.last_sign_in_at) : "Нэвтэрч үзээгүй"}</span>
      <span className="flex justify-end">{mine || a.role === "engineer" ? null : <EditAccount account={a} open={open} teachers={teachers} />}</span>
    </li>
  );
}

function EditAccount({ account: a, open, teachers }: { account: Account; open: boolean; teachers: Accounts["teachers"] }) {
  const own = teachers.find((t) => t.profile_id === a.id);
  const free = teachers.filter((t) => !t.profile_id);
  return (
    <DialogButton label="Засах" title={a.full_name || a.email || "Хэрэглэгч"} description={a.email ?? undefined} variant="secondary" buttonSize="sm">
      <div className="flex flex-col gap-6 text-left">
        <ActionForm action={updateAccount.bind(null, a.id)} submitLabel="Хадгалах">
          {isPortalRole(a.role) ? (
            <p className="text-[14px] text-ink-muted">Сурагчийн данс. Эрх нь өөрчлөгдөхгүй.</p>
          ) : (
            <RoleFields id={a.id} role={a.role as AppRole} teacherId={own?.id} teachers={own ? [own, ...free] : free} />
          )}
          <label className="flex items-start gap-2.5 text-[14px]">
            <input type="checkbox" name="is_active" defaultChecked={open} className="mt-0.5 size-4 shrink-0 accent-accent" />
            Нэвтрэх эрхтэй. Унтраавал бүх төхөөрөмжөөс гарна.
          </label>
        </ActionForm>
        <div className="border-t border-line pt-5">
          <ActionForm action={revokeSessions.bind(null, a.id)} submitLabel="Бүх төхөөрөмжөөс гаргах" submitVariant="secondary" stayOpen>
            <p className="text-[13px] text-ink-muted">Эрх хэвээр үлдэнэ, дахин нэвтрэхэд л болно.</p>
          </ActionForm>
        </div>
      </div>
    </DialogButton>
  );
}

function Avatar({ name, active = false }: { name: string; active?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold",
        active ? "bg-accent text-white" : "bg-sunken text-ink-muted",
      )}
    >
      {initials(name)}
    </span>
  );
}
