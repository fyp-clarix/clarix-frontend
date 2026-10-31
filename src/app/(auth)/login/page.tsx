import { AuthShell } from "@/features/auth/components/auth-shell";
import { LoginForm } from "@/features/auth/components/login-form";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Sign in · Clarix" };

export default function LoginPage() {
  return (
    <AuthShell heading="Sign in">
      {/* LoginForm reads ?next=, which is only known in the browser */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
