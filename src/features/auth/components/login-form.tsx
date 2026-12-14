"use client";

import { FieldGroup } from "@/components/ui/field";
import { ApiError, authApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { DemoAccountsDialog } from "./demo-accounts-dialog";
import { SubmitButton, TextField } from "./form-parts";
import { useSignedInRedirect } from "../hooks/use-signed-in-redirect";
import { DEMO_ACCOUNTS_ON } from "../lib/demo-accounts";
import {
  clearRegisteredEmail,
  peekRegisteredEmail,
} from "../lib/registered-email";
import { loginSchema, type LoginValues } from "../form-schemas";
import { useAuth } from "../hooks/use-auth";

// Only same-site paths: "//host" and "/\host" would leave the site. null means go to the account's home.
function safeNext(next: string | null) {
  return next &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\")
    ? next
    : null;
}

/** Email and password sign-in. Any rejected attempt gets one generic message. */
export function LoginForm() {
  const { logIn } = useAuth();
  useSignedInRedirect(safeNext(useSearchParams().get("next")));

  const [registered] = useState(peekRegisteredEmail);
  useEffect(clearRegisteredEmail, []);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: registered ?? "", password: "" },
  });

  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: logIn, // useSignedInRedirect then moves on to next or the account's home
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 401)
      ) {
        form.setError("root", { message: "Email or password is incorrect." });
        form.setFocus("password");
      } else {
        toast.error("Couldn't sign in. Try again.");
      }
    },
  });

  // Clear the password and any result when the page is hidden, so back/forward never restores them.
  const { resetField, clearErrors } = form;
  const resetLogin = login.reset;
  useLayoutEffect(
    () => () => {
      resetField("password");
      clearErrors();
      resetLogin();
    },
    [resetField, clearErrors, resetLogin],
  );

  const rootError = form.formState.errors.root?.message;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => login.mutate(values))}
    >
      {registered && (
        <p
          className="mb-6 border-l-2 border-chart-2 pl-3 text-sm text-chart-2"
          role="status"
        >
          Account created. Sign in to continue.
        </p>
      )}
      <FieldGroup>
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
        />
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        {rootError && (
          <p className="text-sm text-destructive" role="alert">
            {rootError}
          </p>
        )}
        <SubmitButton pending={login.isPending || login.isSuccess}>
          Sign in
        </SubmitButton>
        {DEMO_ACCOUNTS_ON && <DemoAccountsDialog />}
      </FieldGroup>
      <p className="mt-6 text-sm text-muted-foreground">
        New here?{" "}
        <Link
          href="/register"
          className="text-foreground underline underline-offset-4 hover:text-primary"
        >
          Answer the call
        </Link>
      </p>
    </form>
  );
}
