"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EllipsisIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";

/** One of an event's actions: a link to another page, or something done here. */
export type EventAction = {
  label: string;
  icon: LucideIcon;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Marks a toggle that is on, e.g. featured on Home. */
  active?: boolean;
};

/** The event's actions behind a three-dot button, so the header keeps one visible button. */
export function EventActionsMenu({ actions }: { actions: EventAction[] }) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="More actions"
        title="More actions"
        className={cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "size-10 rounded-sm",
        )}
      >
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-56">
        {actions.map(
          ({ label, icon: Icon, href, onClick, disabled, active }) => (
            <DropdownMenuItem
              key={label}
              disabled={disabled}
              onClick={href ? undefined : onClick}
              render={href ? <Link href={href} /> : undefined}
              className="gap-2.5 py-2"
            >
              <Icon
                className={cn("size-4", active && "fill-primary text-primary")}
                aria-hidden="true"
              />
              {label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
