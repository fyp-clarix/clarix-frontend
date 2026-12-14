import { cn } from "@/lib/utils";
import Image from "next/image";
import { CategoryChip } from "./stock-parts";

const SIZES = { sm: 26, md: 38, lg: 52, xl: 96 } as const;
const CHIP: Record<keyof typeof SIZES, "sm" | "md" | "lg"> = {
  sm: "sm",
  md: "md",
  lg: "lg",
  xl: "lg",
};

/** An inventory item's picture, or its category icon when it has none. Used by inventory and event stock. */
export function ItemImage({
  url,
  categoryCode,
  name,
  size = "md",
  className,
}: {
  url?: string | null;
  categoryCode: string;
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (!url) return <CategoryChip code={categoryCode} size={CHIP[size]} />;
  const px = SIZES[size];
  return (
    <span
      className={cn(
        "inline-block shrink-0 overflow-hidden rounded-sm bg-muted",
        className,
      )}
      style={{ width: px, height: px }}
    >
      <Image
        src={url}
        alt={name}
        width={px}
        height={px}
        unoptimized
        className="size-full object-cover"
      />
    </span>
  );
}
