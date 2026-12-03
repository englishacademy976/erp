import type { Metadata } from "next";
import { AuthShell, AuthTabs } from "@/components/auth-shell";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Бүртгүүлэх" };

/** Only students of a classroom course can sign up: the form asks for their class code and the phone the office has. */
export default function SignUpPage() {
  return (
    <AuthShell>
      <AuthTabs current="/sign-up" />
      <SignUpForm />
    </AuthShell>
  );
}
