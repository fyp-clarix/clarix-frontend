import { AuthShell } from "@/features/auth/components/auth-shell";
import { RegisterForm } from "@/features/auth/components/register-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Register · Clarix" };

export default function RegisterPage() {
  return (
    <AuthShell heading="Answer the call">
      <RegisterForm />
    </AuthShell>
  );
}
