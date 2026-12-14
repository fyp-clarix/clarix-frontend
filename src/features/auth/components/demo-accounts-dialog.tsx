"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, authApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { ArrowRightIcon, Loader2Icon } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../hooks/use-auth";
import { DEMO_GROUPS, DEMO_PASSWORD } from "../lib/demo-accounts";

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

/** "Try a demo account": pick a seeded account and sign in as it. The sign-in page moves on once signed in. */
export function DemoAccountsDialog() {
  const { logIn } = useAuth();
  const [open, setOpen] = useState(false);
  const signIn = useMutation({
    mutationFn: (email: string) =>
      authApi.login({ email, password: DEMO_PASSWORD }),
    onSuccess: logIn,
  });
  const busy = signIn.isPending || signIn.isSuccess;
  const error = signIn.isError
    ? signIn.error instanceof ApiError &&
      (signIn.error.status === 400 || signIn.error.status === 401)
      ? "This account isn't in the database. Run the demo seed first."
      : "Couldn't sign in. Try again."
    : null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full rounded-sm"
        onClick={() => setOpen(true)}
      >
        Try a demo account
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto p-0 sm:max-w-md">
          <div className="px-5 pt-5 pb-3">
            <DialogTitle className="font-heading text-2xl leading-none font-extrabold uppercase">
              Try a demo account
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px]">
              Made-up accounts from the demo seed. Pick one to sign in as them.
            </DialogDescription>
          </div>
          {error && (
            <p
              className="mx-5 mb-2 border-l-2 border-destructive pl-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="pb-3">
            {DEMO_GROUPS.map((group) => (
              <section key={group.label} aria-label={group.label}>
                <h3 className="px-5 pt-3 pb-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  {group.label}
                </h3>
                <ul>
                  {group.accounts.map((account) => {
                    const mine = signIn.variables === account.email && busy;
                    return (
                      <li key={account.email}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => signIn.mutate(account.email)}
                          className={cn(
                            "group flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:cursor-default",
                            busy && !mine && "opacity-50",
                          )}
                        >
                          <span
                            className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary font-mono text-xs font-semibold text-secondary-foreground"
                            aria-hidden="true"
                          >
                            {initials(account.name)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-2">
                              <span className="truncate text-sm font-medium">
                                {account.name}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] tracking-[0.12em] text-primary uppercase">
                                {account.role}
                              </span>
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {account.tryThis}
                            </span>
                          </span>
                          {mine ? (
                            <Loader2Icon
                              className="size-4 shrink-0 text-muted-foreground motion-safe:animate-spin"
                              aria-label="Signing in"
                            />
                          ) : (
                            <ArrowRightIcon
                              className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
