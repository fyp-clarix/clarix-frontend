"use client";

import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { NudgeView } from "../hooks/use-nudge";

/**
 * What Sirius says when it pops up: one short question with a yes and a no, the details behind it on request, then how
 * it went. It is a live region, so a screen reader hears the question; the region stays mounted while empty.
 */
export function NudgeBubble({
  view,
  reduced,
  onAccept,
  onDecline,
  onClose,
  onHold,
}: {
  view: NudgeView | null;
  reduced: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onClose: () => void;
  /** True while the user is on the bubble, so it isn't taken away mid-read. */
  onHold: (held: boolean) => void;
}) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute right-0 bottom-full mb-3 w-[min(20rem,calc(100vw-1.5rem))]"
    >
      <AnimatePresence>
        {view && (
          <motion.div
            key={view.nudge.id}
            role="group"
            aria-label="Sirius suggests"
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    y: 8,
                    scale: 0.96,
                    transition: { duration: 0.14 },
                  }
            }
            transition={
              reduced
                ? { duration: 0 }
                : { type: "spring", duration: 0.32, bounce: 0.28 }
            }
            onPointerEnter={() => onHold(true)}
            onPointerLeave={() => onHold(false)}
            onFocus={() => onHold(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) onHold(false);
            }}
            className="pointer-events-auto relative origin-bottom-right rounded-2xl rounded-br-md border border-border bg-card p-3.5 text-card-foreground shadow-[0_14px_40px_-10px_rgb(20_24_28/0.45)]"
          >
            <Body
              view={view}
              onAccept={onAccept}
              onDecline={onDecline}
              onClose={onClose}
              onHold={onHold}
            />
            {/* The tail, pointing down at the cat. */}
            <span
              aria-hidden="true"
              className="absolute right-9 -bottom-[7px] size-3 rotate-45 border-r border-b border-border bg-card"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Body({
  view,
  onAccept,
  onDecline,
  onClose,
  onHold,
}: {
  view: NudgeView;
  onAccept: () => void;
  onDecline: () => void;
  onClose: () => void;
  onHold: (held: boolean) => void;
}) {
  const [details, setDetails] = useState(false);
  const pathname = usePathname();
  const { nudge } = view;

  if (view.phase === "running")
    return (
      <p className="flex items-center gap-2 text-sm" role="status">
        <span
          className="size-2 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
          aria-hidden="true"
        />
        {view.progress ?? "On it…"}
      </p>
    );

  if (view.phase === "done" || view.phase === "failed") {
    const ok = view.phase === "done";
    // Same-site paths only, whatever came down the stream, and never a link to the page already open.
    const links =
      view.phase === "done"
        ? view.links.filter(
            (link) => /^\/(?![\/\\])/.test(link.href) && link.href !== pathname,
          )
        : [];
    return (
      <div className="grid gap-2.5">
        <p className="flex items-start gap-2 pr-6 text-sm">
          {ok ? (
            <CheckIcon
              className="mt-0.5 size-4 shrink-0 text-chart-2"
              aria-hidden="true"
            />
          ) : (
            <TriangleAlertIcon
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
          )}
          <span>{ok ? view.text : view.message}</span>
        </p>
        {ok && links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[13px] font-medium text-foreground no-underline hover:border-foreground/40"
              >
                {link.label}
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
        <CloseButton onClose={onClose} />
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <p className="pr-6 text-[15px] leading-snug font-medium text-foreground">
        {nudge.ask}
      </p>
      {details && (
        <div className="grid gap-2">
          <dl className="grid gap-1.5 rounded-xl bg-muted/60 px-3 py-2.5 dark:bg-background/60">
            {nudge.fields.map((field) => (
              <div
                key={field.label}
                className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 text-[13px]"
              >
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="min-w-0 font-medium break-words text-foreground">
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
          {nudge.warning && (
            <p className="flex items-start gap-1.5 text-[13px] text-chart-1">
              <TriangleAlertIcon
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {nudge.warning}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAccept}
          className="inline-flex h-8 items-center rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {nudge.accept}
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="inline-flex h-8 items-center rounded-full border border-border px-3.5 text-[13px] font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Not now
        </button>
        {nudge.fields.length > 0 && (
          <button
            type="button"
            aria-expanded={details}
            onClick={() => {
              setDetails((d) => !d);
              // Reading the details takes longer than the cat would wait.
              onHold(true);
            }}
            className="ml-auto inline-flex h-8 items-center gap-1 rounded-sm px-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Details
            <ChevronDownIcon
              className={cn(
                "size-3.5 transition-transform motion-reduce:transition-none",
                details && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      <CloseButton onClose={onDecline} label="Not now" />
    </div>
  );
}

function CloseButton({
  onClose,
  label = "Close",
}: {
  onClose: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClose}
      className="absolute top-2 right-2 grid size-6 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <XIcon className="size-3.5" aria-hidden="true" />
    </button>
  );
}
