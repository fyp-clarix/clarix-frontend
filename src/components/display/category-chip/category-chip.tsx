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
