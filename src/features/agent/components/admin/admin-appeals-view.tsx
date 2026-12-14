"use client";

import { useAppealUrgency } from "../../queries";
import { SuggestionsList } from "../suggestions/suggestions-list";
import { UrgencyList } from "../urgency/urgency-list";

const heading =
  "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

/**
 * Admin → Appeals: appeals (requests with no event) by urgency, which the system admin can override, and the
 * agents' flags no organization reviews (an appeal that may need a look, two appeals that may be the same).
 */
export function AdminAppealsView() {
  const urgency = useAppealUrgency();

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Appeals
        </h1>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          Funds-only appeals scored by the triage agent, and what the agents
          flagged for you to look at. A flag blocks and hides nothing.
        </p>
      </div>

      <section aria-labelledby="flags-heading" className="grid gap-3">
        <h2 id="flags-heading" className={heading}>
          Needs a look
        </h2>
        <SuggestionsList empty="Nothing flagged with this status." />
      </section>

      <section aria-labelledby="appeal-urgency-heading" className="grid gap-3">
        <h2 id="appeal-urgency-heading" className={heading}>
          Appeals by urgency
        </h2>
        {urgency.isError ? (
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load the appeals&apos; urgency.
          </p>
        ) : (
          <UrgencyList
            items={urgency.data}
            isLoading={urgency.isLoading}
            canOverride
            hrefFor={(id) => `/appeals/${id}`}
            empty="No open appeal has been scored yet."
          />
        )}
      </section>
    </div>
  );
}
