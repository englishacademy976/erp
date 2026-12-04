import { buttonClasses } from "@eam/ui";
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
