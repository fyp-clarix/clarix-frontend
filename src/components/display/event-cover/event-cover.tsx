import { cn } from "@/lib/utils";
import Image from "next/image";

/** An event's 16:9 cover picture, or the shared placeholder picture when it has none. */
export function EventCover({ url, title, className, priority }: { url?: string | null; title: string; className?: string; priority?: boolean }) {
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-muted", className)}>
      <Image
        src={url ?? "/event-cover-placeholder.webp"}
        // The illustration is decoration; an uploaded cover shows the event itself.
        alt={url ? `Cover picture for ${title}` : ""}
        fill
        unoptimized
        priority={priority}
        sizes="(min-width: 1024px) 1024px, 100vw"
        className="object-cover"
      />
    </div>
  );
}
