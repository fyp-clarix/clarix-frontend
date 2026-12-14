"use client";

import { LiveFlashLi } from "@/components/display/live-flash-li";
import { Button } from "@/components/ui/button";
import { StatusLabel } from "@/features/event/components/status-label";
import { errorMessage, type MyVolunteerAssignment } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  CalendarRangeIcon,
  CheckIcon,
  Loader2Icon,
  MapPinIcon,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { MISSION_STATUS } from "../../constants";
import { portion } from "../../lib/units";
import { useAnswerOffer } from "../../queries/volunteer";

/** One of the volunteer's offers or missions. An open offer is answered here; anything else links to its mission. */
export function OfferCard({ offer }: { offer: MyVolunteerAssignment }) {
  const answer = useAnswerOffer();
  const { mission } = offer;
  const open = offer.status === "OFFERED";

  async function reply(choice: "accept" | "decline") {
    try {
      await answer.mutateAsync({ offerId: offer.id, answer: choice });
      toast.success(
        choice === "accept"
          ? "Offer accepted. You're on this mission."
          : "Offer declined.",
      );
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't answer the offer. Try again."));
    }
  }

  return (
    <LiveFlashLi
      value={`${offer.status}:${mission.status}`}
      className={cn(
        "grid content-start gap-3 rounded-sm border bg-card p-4",
        open ? "border-primary/55" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <span
            className={cn(
              "font-mono text-[11px] font-semibold tracking-[0.14em] uppercase",
              open ? "text-primary" : "text-muted-foreground",
            )}
          >
            {open
              ? `Offer · ${dateFormat.format(new Date(offer.offeredAt))}`
              : "Your mission"}
          </span>
          <span className="font-semibold text-foreground">
            {mission.item.description} ·{" "}
            {portion(mission.quantity, mission.item.unit)}
          </span>
        </div>
        <StatusLabel status={MISSION_STATUS[mission.status]} />
      </div>
      <div className="grid gap-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
          {mission.request.location.name} ·{" "}
          {mission.request.location.publicAddress}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarRangeIcon className="size-3.5 shrink-0" aria-hidden="true" />
          {mission.event.title} · {mission.request.title}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {open && (
          <>
            <Button
              size="sm"
              className="rounded-sm"
              disabled={answer.isPending}
              onClick={() => reply("accept")}
            >
              {answer.isPending && answer.variables?.answer === "accept" ? (
                <Loader2Icon
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CheckIcon aria-hidden="true" />
              )}
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-sm"
              disabled={answer.isPending}
              onClick={() => reply("decline")}
            >
              Decline
            </Button>
          </>
        )}
        <Link
          href={`/missions/${mission.id}`}
          className="ml-auto inline-flex items-center gap-1 text-sm underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          {offer.status === "ACCEPTED" && mission.status === "IN_PROGRESS"
            ? "Open to mark complete"
            : "Details"}
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </LiveFlashLi>
  );
}
