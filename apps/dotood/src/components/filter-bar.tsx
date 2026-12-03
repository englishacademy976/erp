import { buttonClasses, cn, Input, Select } from "@eam/ui";
import { Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";

/** `emptyLabel` names what an unset filter shows, when that is not simply everything. */
export type FilterSelect = { name: string; label: string; value?: string; options: { value: string; label: string }[]; emptyLabel?: string };

/**
 * One row of filters above a list. A GET form, so filters live in the URL and survive reloads and sharing.
 * `next/form` turns the submit into a client-side navigation.
 */
export function FilterBar({
  action,
  q,
  placeholder = "Хайх…",
  selects = [],
  hidden = {},
  className,
}: {
  action: string;
  q?: string;
  placeholder?: string;
  selects?: FilterSelect[];
  hidden?: Record<string, string | undefined>;
  className?: string;
}) {
  const active = Boolean(q) || selects.some((s) => s.value);
  return (
    <Form action={action} className={cn("flex flex-wrap items-end gap-2", className)}>
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="relative min-w-56 flex-1 sm:max-w-72">
        <span className="sr-only">Хайх</span>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-faint" />
        <Input name="q" type="search" defaultValue={q} placeholder={placeholder} className="pl-8" />
      </label>
      {selects.map((s) => (
        <label key={s.name} className="min-w-40">
          <span className="sr-only">{s.label}</span>
          <Select name={s.name} defaultValue={s.value ?? ""} aria-label={s.label}>
            <option value="">{s.emptyLabel ?? `${s.label}: бүгд`}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </label>
      ))}
      <button type="submit" className={buttonClasses({ variant: "secondary" })}>
        Шүүх
      </button>
      {active ? (
        <Link href={action} className={buttonClasses({ variant: "ghost" })}>
          Цэвэрлэх
        </Link>
      ) : null}
    </Form>
  );
}
