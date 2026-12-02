import { cn } from "@/lib/utils";
import {
  BoxesIcon,
  BrushCleaningIcon,
  DropletsIcon,
  HandCoinsIcon,
  HandHelpingIcon,
  PillIcon,
  ShirtIcon,
  SoapDispenserDropletIcon,
  StethoscopeIcon,
  TentIcon,
  TruckIcon,
  UtensilsIcon,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

// Services share a hue with the goods closest to them and are told apart by an outlined chip, icon and label.
const CATEGORY_LOOK: Record<string, { label: string; icon: LucideIcon; hue: string; service?: boolean }> = {
  HYGIENE: { label: "Hygiene", icon: SoapDispenserDropletIcon, hue: "teal" },
  CLEANUP: { label: "Clean-up", icon: BrushCleaningIcon, hue: "teal", service: true },
  CLOTHING: { label: "Clothing", icon: ShirtIcon, hue: "violet" },
  PHYSICAL_ASSISTANCE: { label: "Helping hands", icon: HandHelpingIcon, hue: "violet", service: true },
  FOOD: { label: "Food", icon: UtensilsIcon, hue: "orange" },
  TRANSPORT: { label: "Transport", icon: TruckIcon, hue: "orange", service: true },
  WATER: { label: "Water", icon: DropletsIcon, hue: "blue" },
  SHELTER_SUPPLIES: { label: "Shelter", icon: TentIcon, hue: "ochre" },
  MEDICAL_SUPPLIES: { label: "Medical supplies", icon: PillIcon, hue: "rose" },
  MEDICAL_ASSISTANCE: { label: "Medical care", icon: StethoscopeIcon, hue: "rose", service: true },
  MONETARY: { label: "Funds", icon: HandCoinsIcon, hue: "" },
};

export const lookFor = (code: string) => CATEGORY_LOOK[code] ?? { label: code, icon: BoxesIcon, hue: "" };

/** The category's colour as a CSS custom property, read by chips, bars and meters inside it. */
export function categoryColor(code: string) {
  const { hue } = lookFor(code);
  return { "--c": hue ? `var(--cat-${hue})` : "var(--muted-foreground)" } as CSSProperties;
}

const CHIP_SIZES = { sm: "size-6.5 text-sm [&_svg]:size-3.5", md: "size-9.5 [&_svg]:size-4.5", lg: "size-13 [&_svg]:size-6.5" };

export function CategoryChip({ code, size = "md" }: { code: string; size?: keyof typeof CHIP_SIZES }) {
  const { icon: Icon, service, label } = lookFor(code);
  return (
    <span
      style={categoryColor(code)}
      title={`${label} · ${service ? "service" : "goods"}`}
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

/**
 * A category as a round filter pill: a round icon (filled for goods, outlined for services) and its name. Selected,
 * it takes the category's own colour. Used by every "filter by what is needed" row, so they always look alike.
 */
export function CategoryFilterPill({ code, label, on, onClick }: { code: string; label: string; on: boolean; onClick: () => void }) {
  const { icon: Icon, service } = lookFor(code);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={categoryColor(code)}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border py-0.5 pr-3 pl-0.5 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        on ? "border-(--c) bg-[color-mix(in_srgb,var(--c)_14%,var(--card))]" : "border-border bg-card hover:border-foreground/40",
      )}
    >
      <span className={cn("grid size-6 place-items-center rounded-full [&_svg]:size-3.5", service ? "border border-(--c)" : "bg-[color-mix(in_srgb,var(--c)_28%,var(--card))]")}>
        <Icon aria-hidden="true" />
      </span>
      {label}
    </button>
  );
}
