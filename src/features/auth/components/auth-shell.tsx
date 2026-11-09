"use client";

import { BackLink } from "@/components/layout/back-link";
import { ReliefBoard } from "@/components/display/relief-board";
import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

type AuthShellProps = {
  heading: string;
  children: ReactNode;
};

/** Sign-in and registration layout: the relief board beside the form. The board hides below md. */
export function AuthShell({ heading, children }: AuthShellProps) {
  // Next keeps visited pages mounted (cacheComponents), so a revisit would show the last attempt.
  // A new key on each push/replace starts the form fresh; back/forward keeps it.
  const { bfcacheId } = useRouter();

  return (
    <main className="grid min-h-dvh flex-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-end border-r border-border bg-sidebar px-8 pt-24 pb-14 md:flex lg:px-12">
        <ReliefBoard className="w-full max-w-xl" />
      </aside>
      <div className="flex items-center justify-center px-5 pt-26 pb-14 md:pt-18">
        <div className="w-full max-w-sm">
          <BackLink className="mb-6 -ml-0.5" />
          <h1 className="mb-8 font-heading text-5xl leading-[0.9] font-extrabold tracking-[0.01em] text-foreground uppercase">
            {heading}
          </h1>
          <Fragment key={bfcacheId}>{children}</Fragment>
        </div>
      </div>
    </main>
  );
}
