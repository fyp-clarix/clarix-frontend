import { cn } from "@/lib/utils";
import {
  BellIcon,
  Building2Icon,
  CalendarRangeIcon,
  CheckIcon,
  CircleDollarSignIcon,
  ClipboardListIcon,
  PackageIcon,
  TriangleAlertIcon,
  TruckIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { NotificationIcon as IconName } from "../lib/copy";

const ICONS: Record<IconName, LucideIcon> = {
  mission: TruckIcon,
  stock: PackageIcon,
  alert: TriangleAlertIcon,
  money: CircleDollarSignIcon,
  done: CheckIcon,
  people: UsersIcon,
  request: ClipboardListIcon,
  event: CalendarRangeIcon,
  org: Building2Icon,
  system: BellIcon,
};

/** A small tile; brass when the notification asks for something. */
export function NotificationIcon({
  name,
  action,
  className,
}: {
  name: IconName;
  action: boolean;
  className?: string;
}) {
  const Icon = ICONS[name];
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-sm",
        action
          ? "bg-primary/15 text-primary"
          : "bg-muted text-muted-foreground",
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-4" />
    </span>
  );
}
