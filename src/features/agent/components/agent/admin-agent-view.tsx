"use client";

import Link from "next/link";
import { ActionHistory } from "../history/action-history";

/**
 * Admin → Agent: what Sirius carried out after a system admin approved it (an event created, an organization
 * approved, an account suspended). The flags that wait for the admin stay with the appeals they are about.
 */
export function AdminAgentView() {
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Agent
        </h1>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          What Sirius did for the platform after an admin approved it.
          Organizations keep their own history in their workspace. What still
          needs a look is under{" "}
          <Link
            href="/admin/appeals"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Appeals
          </Link>
          .
        </p>
      </div>
      <ActionHistory />
    </div>
  );
}
