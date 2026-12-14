import { cn } from "@/lib/utils";
import Avatar from "boring-avatars";
import Image from "next/image";

// The Monsoon Slate palette (globals.css chart tokens): bronze, sage, slate blue, clay and mute.
const PALETTE = ["#7e5f2a", "#4a6a5c", "#4f667b", "#8a5e3f", "#566169"];

type EntityAvatarProps = {
  /** The uploaded picture; null or undefined draws the placeholder. */
  url?: string | null;
  /** Seeds the placeholder, so one account or organization always gets the same pattern. */
  id: string;
  /** Also the image's accessible name. */
  name: string;
  /** Pixels; the image is square. */
  size?: number;
  /** People are round with a soft pattern; organizations are square with a geometric one, so the two read apart. */
  kind?: "account" | "organization";
  className?: string;
};

/**
 * A profile picture or organization logo, or a placeholder generated in the browser from the id
 * (boring-avatars draws it locally, so the id is never sent anywhere).
 */
export function EntityAvatar({ url, id, name, size = 36, kind = "account", className }: EntityAvatarProps) {
  const shape = kind === "account" ? "rounded-full" : "rounded-sm";
  return (
    // The placeholder is an <svg>: buttons and menu items shrink unsized svgs to an icon, so it is pinned to the frame.
    <span className={cn("inline-block shrink-0 overflow-hidden bg-muted [&>svg]:size-full!", shape, className)} style={{ width: size, height: size }}>
      {url ? (
        // Already resized and cropped by the server, so Next's image optimizer has nothing to do.
        <Image src={url} alt={name} width={size} height={size} unoptimized className="size-full object-cover" />
      ) : (
        <Avatar name={id} size={size} variant={kind === "account" ? "beam" : "bauhaus"} colors={PALETTE} square title={false} aria-label={name} role="img" />
      )}
    </span>
  );
}
