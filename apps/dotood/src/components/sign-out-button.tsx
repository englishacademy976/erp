import { buttonClasses, cn } from "@eam/ui";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/(public)/login/actions";

export function SignOutButton({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm", className: cn(compact && "px-2", className) })} title="Гарах">
        <LogOut aria-hidden />
        {compact ? <span className="sr-only">Гарах</span> : "Гарах"}
      </button>
    </form>
  );
}
