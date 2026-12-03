import { buttonClasses, cn, focusRing } from "@eam/ui";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={buttonClasses({ variant: "secondary", className })}>
        <LogOut aria-hidden />
        Гарах
      </button>
    </form>
  );
}

/** The sidebar's compact sign-out. */
export function SignOutIconButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        aria-label="Гарах"
        title="Гарах"
        className={cn("grid size-9 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink", focusRing)}
      >
        <LogOut className="size-[18px]" aria-hidden />
      </button>
    </form>
  );
}
