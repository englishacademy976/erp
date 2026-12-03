import { buttonClasses } from "@eam/ui";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className={buttonClasses({ variant: "secondary" })}>
        <LogOut aria-hidden />
        Гарах
      </button>
    </form>
  );
}
