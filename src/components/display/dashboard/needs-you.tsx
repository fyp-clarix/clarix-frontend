import { cn } from "@/lib/utils";
import {
  CheckCircle2Icon,
  ChevronRightIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

export type NeedsYouItem = {
  key: string;
  href: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  tone: "action" | "warn";
};

/**
 * What waits on the viewer right now, most pressing first; a quiet all-clear when nothing does. With `matchRow`,
 * on wide screens the list takes the height of the panel beside it and scrolls inside when it has more.
 */
export function NeedsYou({
  items,
  loading,
  matchRow = false,
  allClear = "All clear. Nothing waits on your organization.",
}: {
  items: NeedsYouItem[];
  loading: boolean;
  matchRow?: boolean;
  allClear?: string;
}) {
  return (
    <section
      aria-labelledby="dash-needs"
      className={cn(
        "relative rounded-md border border-border bg-card",
        matchRow && "lg:min-h-64",
      )}
    >
      {/* Out of the flow on wide screens, so only the neighbouring panel sets the row's height. */}
      <div
        className={cn(
          "flex flex-col gap-4 p-5",
          matchRow && "lg:absolute lg:inset-0",
        )}
      >
        <h2
          id="dash-needs"
          className="font-heading text-xl leading-none font-extrabold uppercase"
        >
          Needs you
        </h2>
        {loading ? null : items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2Icon
              className="size-4 text-[#5f8a76]"
              aria-hidden="true"
            />
            {allClear}
          </p>
        ) : (
          <ul className="-mr-2 grid min-h-0 flex-1 content-start divide-y divide-border overflow-y-auto overscroll-contain pr-2">
            {items.map(({ key, href, icon: Icon, title, detail, tone }) => (
              <li key={key}>
                <Link
                  href={href}
                  className="group flex items-center gap-3.5 py-3.5 first:pt-1 last:pb-1"
                >
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full",
                      tone === "warn"
                        ? "bg-destructive/12 text-destructive"
                        : "bg-primary/12 text-primary",
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate text-[14px] font-medium group-hover:underline">
                      {title}
                    </span>
                    {detail && (
                      <span className="truncate text-[12px] text-muted-foreground">
                        {detail}
                      </span>
                    )}
                  </span>
                  <ChevronRightIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
