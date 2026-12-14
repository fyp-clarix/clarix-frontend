"use client";

import { FieldGroup } from "@/components/ui/field";
import { ApiError, applyFieldErrors, authApi } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { SubmitButton, TextField } from "./form-parts";
import { useSignedInRedirect } from "../hooks/use-signed-in-redirect";
import { setRegisteredEmail } from "../lib/registered-email";
import { registerSchema, type RegisterValues } from "../form-schemas";

const FIELDS = ["displayName", "email", "password", "phone"] as const;

/** New member registration. It does not sign in: success goes to /login with the email filled in. */
export function RegisterForm() {
  const router = useRouter();
  useSignedInRedirect();

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: "", email: "", password: "", phone: "" },
  });

  const register = useMutation({
    mutationFn: ({ phone, ...values }: RegisterValues) =>
      authApi.register(phone ? { ...values, phone } : values),
    onSuccess: (account) => {
      setRegisteredEmail(account.email);
      router.push("/login");
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        form.setError(
          "email",
          { message: "An account with this email already exists." },
          { shouldFocus: true },
        );
        return;
      }
      const rest = applyFieldErrors(error, form.setError, FIELDS);
      const first = FIELDS.find((f) => form.getFieldState(f).error);
      if (first) form.setFocus(first);
      if (rest.length)
        toast.error(
          error instanceof ApiError && error.status === 400
            ? rest.join(" ")
            : "Couldn't create the account. Try again.",
        );
    },
  });

  // Clear the password and any result when the page is hidden, so back/forward never restores them.
  const { resetField } = form;
  const resetRegister = register.reset;
  useLayoutEffect(
    () => () => {
      resetField("password");
      resetRegister();
    },
    [resetField, resetRegister],
  );

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => register.mutate(values))}
    >
      <FieldGroup>
        <TextField
          control={form.control}
          name="displayName"
          label="Name"
          autoComplete="name"
        />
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
          autoComplete="new-password"
          hint="At least 12 characters."
        />
        <TextField
          control={form.control}
          name="phone"
          label="Phone · optional"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="+60123456789"
        />
        <SubmitButton pending={register.isPending || register.isSuccess}>
          Create account
        </SubmitButton>
      </FieldGroup>
      <p className="mt-6 text-sm text-muted-foreground">
        Already answering?{" "}
        <Link
          href="/login"
          className="text-foreground underline underline-offset-4 hover:text-primary"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
