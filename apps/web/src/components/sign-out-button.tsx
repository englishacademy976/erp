import { buttonClasses } from "@eam/ui";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/(public)/login/actions";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={signOut}>
      <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm", className: compact ? "px-2" : "" })} title="Гарах">
        <LogOut aria-hidden />
        {compact ? <span className="sr-only">Гарах</span> : "Гарах"}
      </button>
    </form>
  );
}
