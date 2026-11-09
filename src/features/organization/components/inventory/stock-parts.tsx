import { cn } from "@/lib/utils";
import {
  BoxesIcon,
  BrushCleaningIcon,
  CircleCheckIcon,
  CircleXIcon,
  BellOffIcon,
  DropletsIcon,
  HandHelpingIcon,
  PillIcon,
  ShirtIcon,
  SoapDispenserDropletIcon,
  StethoscopeIcon,
  TentIcon,
  TriangleAlertIcon,
  TruckIcon,
  UtensilsIcon,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import type { StockStatus } from "../../lib/inventory-stock";

// Services share a hue with the goods closest to them and are told apart by an outlined chip, icon and label.
const CATEGORY_LOOK: Record<string, { icon: LucideIcon; hue: string; service?: boolean }> = {
  HYGIENE: { icon: SoapDispenserDropletIcon, hue: "teal" },
  CLEANUP: { icon: BrushCleaningIcon, hue: "teal", service: true },
  CLOTHING: { icon: ShirtIcon, hue: "violet" },
  PHYSICAL_ASSISTANCE: { icon: HandHelpingIcon, hue: "violet", service: true },
  FOOD: { icon: UtensilsIcon, hue: "orange" },
  TRANSPORT: { icon: TruckIcon, hue: "orange", service: true },
  WATER: { icon: DropletsIcon, hue: "blue" },
  SHELTER_SUPPLIES: { icon: TentIcon, hue: "ochre" },
  MEDICAL_SUPPLIES: { icon: PillIcon, hue: "rose" },
  MEDICAL_ASSISTANCE: { icon: StethoscopeIcon, hue: "rose", service: true },
};

const lookFor = (code: string) => CATEGORY_LOOK[code] ?? { icon: BoxesIcon, hue: "" };

/** The category's colour as a CSS custom property, read by chips, bars and meters inside it. */
export function categoryColor(code: string) {
  const { hue } = lookFor(code);
  return { "--c": hue ? `var(--cat-${hue})` : "var(--muted-foreground)" } as CSSProperties;
}

export const sectionLabel = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

const CHIP_SIZES = { sm: "size-6.5 text-sm [&_svg]:size-3.5", md: "size-9.5 [&_svg]:size-4.5", lg: "size-13 [&_svg]:size-6.5" };

export function CategoryChip({ code, size = "md" }: { code: string; size?: keyof typeof CHIP_SIZES }) {
  const { icon: Icon, service } = lookFor(code);
  return (
    <span
      style={categoryColor(code)}
      title={service ? "Service" : "Goods"}
      className={cn(
        "grid shrink-0 place-items-center rounded-sm border-[1.5px] text-foreground",
        CHIP_SIZES[size],
        service ? "border-(--c) bg-transparent" : "border-transparent bg-[color-mix(in_srgb,var(--c)_28%,var(--card))]",
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

const STATUS: Record<StockStatus, { label: string; icon: LucideIcon; className: string }> = {
  ok: { label: "OK", icon: CircleCheckIcon, className: "text-chart-2" },
  low: { label: "Running low", icon: TriangleAlertIcon, className: "text-destructive" },
  out: { label: "Out of stock", icon: CircleXIcon, className: "bg-destructive text-background" },
  unset: { label: "No alert level", icon: BellOffIcon, className: "text-muted-foreground" },
};

export function StatusBadge({ status }: { status: StockStatus }) {
  const { label, icon: Icon, className } = STATUS[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-sm px-1.5 py-1 font-mono text-[11.5px] leading-none font-medium whitespace-nowrap", className)}>
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}

type StockMeterProps = {
  /** From 0 to 1. */
  value?: number;
  bad?: boolean;
  /** Shows the alert tick at 25%. */
  tick?: boolean;
};

/** The thin bar along a card's bottom edge. The card needs `relative` and enough bottom padding. */
export function StockMeter({ value = 0, bad, tick }: StockMeterProps) {
  return (
    <div className="absolute inset-x-0 bottom-0 h-1.25 bg-secondary" aria-hidden="true">
      <i className={cn("absolute inset-y-0 left-0 transition-[width] duration-200 motion-reduce:transition-none", bad ? "bg-destructive" : "bg-(--c)")} style={{ width: `${(value * 100).toFixed(1)}%` }} />
      {tick && <b className="absolute -top-0.5 bottom-0 left-1/4 w-0.5 bg-foreground" title="Alert level" />}
    </div>
  );
}
