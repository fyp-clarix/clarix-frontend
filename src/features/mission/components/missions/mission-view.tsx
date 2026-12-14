"use client";

import { usePageContext } from "@/hooks/use-page-context";
import { OrgLink } from "@/components/display/org-link";
import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { ApiError, errorMessage } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  CameraIcon,
  CircleXIcon,
  HandHelpingIcon,
  ImageIcon,
  Loader2Icon,
  MapPinIcon,
  UserPlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MISSION_STATUS, PROOF_LABEL } from "../../constants";
import { portion } from "../../lib/units";
import { isFull, volunteerCount } from "../../lib/volunteers";
import { useMission } from "../../queries/missions";
import { useAnswerOffer } from "../../queries/volunteer";
import { CancelPortionDialog } from "../dialogs/cancel-portion-dialog";
import { CompleteMissionDialog } from "../dialogs/complete-mission-dialog";
import { OfferVolunteerDialog } from "../dialogs/offer-volunteer-dialog";
import { MissionRouteMap } from "./mission-route-map";
import { RequestProgress } from "./request-progress";
import { ProofGallery } from "./proof-gallery";
import { VolunteersList } from "./volunteers-list";

const label =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

/**
 * /missions/[missionId]: one accepted portion for the people linked to it. Every action comes from the response's
 * `viewer` flags, never from roles worked out here; the backend checks each one again.
 */
export function MissionView() {
  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-start px-5 pt-26 pb-16">
      <MissionContent />
    </main>
  );
}

function MissionContent() {
  const { missionId } = useParams<{ missionId: string }>();
  const query = useMission(missionId);
  const [dialog, setDialog] = useState<"offer" | "complete" | "cancel" | null>(
    null,
  );
  const shown = query.data;
  usePageContext(
    shown
      ? {
          view: "Mission page",
          entities: [
            { kind: "event", id: shown.event.id, label: shown.event.title },
            {
              kind: "request",
              id: shown.request.id,
              label: shown.request.title,
            },
            {
              kind: "mission",
              id: shown.id,
              label: `${portion(shown.commitment.acceptedQuantity, shown.item.unit)} · ${shown.item.description} from ${shown.contributor.name}`,
            },
          ],
        }
      : null,
  );

  if (query.isLoading) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-12 w-96 max-w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    // 404 also covers a mission the caller isn't linked to; the backend doesn't say which.
    const missing =
      query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="grid max-w-md gap-3 pt-6">
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          {missing ? "Mission not found" : "Couldn't load this mission"}
        </h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">
            It doesn&apos;t exist, or you&apos;re not linked to it.
          </p>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start rounded-sm"
            onClick={() => query.refetch()}
          >
            Retry
          </Button>
        )}
        <Link
          href="/home"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "justify-self-start rounded-sm",
          )}
        >
          Go home
        </Link>
      </div>
    );
  }

  const mission = query.data;
  const { viewer, completion } = mission;
  const amount = portion(
    mission.commitment.acceptedQuantity,
    mission.item.unit,
  );

  const hasAction = viewer.canComplete || viewer.canOffer || viewer.canCancel;

  return (
    <div className="grid gap-6">
      <BackLink
        fallback="/home"
        label="Back"
        className="-ml-0.5 justify-self-start"
      />

      {viewer.myOffer?.status === "OFFERED" && (
        <OfferBanner offerId={viewer.myOffer.id} />
      )}

      {/* What, how much, from whom, to where; the one or two things to do sit beside it. */}
      <header className="grid gap-4 rounded-md border border-border bg-card p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusLabel status={MISSION_STATUS[mission.status]} />
            <Link
              href={`/events/${mission.event.id}?request=${mission.request.id}`}
              className="min-w-0 truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {mission.event.title} · {mission.request.title}
            </Link>
          </div>
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-2 font-heading text-[clamp(1.9rem,4.2vw,2.6rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
            <CategoryChip code={mission.item.category.code} />
            <span className="min-w-0">
              {amount} · {mission.item.description}
            </span>
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <OrgLink id={mission.contributor.id}>
              <EntityAvatar
                url={mission.contributor.logoUrl}
                id={mission.contributor.id}
                name={mission.contributor.name}
                size={20}
                kind="organization"
              />
              <span className="min-w-0 font-medium text-foreground">
                {mission.contributor.name}
              </span>
            </OrgLink>
            <ArrowRightIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span
              className="min-w-0 truncate"
              title={mission.request.location.publicAddress}
            >
              {mission.request.location.name}
            </span>
          </p>
        </div>

        {hasAction && (
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {viewer.canCancel && (
              <Button
                variant="ghost"
                className="rounded-sm text-destructive hover:text-destructive"
                onClick={() => setDialog("cancel")}
              >
                Cancel
              </Button>
            )}
            {viewer.canOffer && (
              <Button
                variant={viewer.canComplete ? "outline" : "default"}
                className="rounded-sm"
                disabled={isFull(mission)}
                title={isFull(mission) ? "Every place is taken" : undefined}
                onClick={() => setDialog("offer")}
              >
                <UserPlusIcon aria-hidden="true" />
                {isFull(mission) ? "Full" : "Add volunteer"}
              </Button>
            )}
            {viewer.canComplete && (
              <Button
                className="rounded-sm"
                onClick={() => setDialog("complete")}
              >
                <CameraIcon aria-hidden="true" />
                Mark delivered
              </Button>
            )}
          </div>
        )}
      </header>

      {mission.status === "CANCELLED" && (
        <p
          className="flex items-start gap-2.5 rounded-sm border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
          role="status"
        >
          <CircleXIcon
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span>
            <b className="font-semibold">
              Cancelled
              {mission.commitment.cancelledAt &&
                ` ${dateFormat.format(new Date(mission.commitment.cancelledAt))}`}
            </b>
            {mission.commitment.cancellationReason && (
              <> · &ldquo;{mission.commitment.cancellationReason}&rdquo;</>
            )}
          </span>
        </p>
      )}

      <MissionRouteMap mission={mission} />

      <RequestProgress mission={mission} />

      <section aria-labelledby="volunteers-heading" className="grid gap-2.5">
        <h2 id="volunteers-heading" className={label}>
          Volunteers · {volunteerCount(mission)}
        </h2>
        <VolunteersList volunteers={mission.volunteers} />
      </section>

      {completion && (
        <section aria-labelledby="completion-heading" className="grid gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="completion-heading" className={label}>
              Delivered ·{" "}
              {portion(completion.claimedQuantity, mission.item.unit)}
            </h2>
            <span className="font-mono text-[11px] text-muted-foreground">
              {dateFormat.format(new Date(completion.submittedAt))} ·{" "}
              {PROOF_LABEL}
            </span>
          </div>
          {viewer.canSeePhotos && completion.photos.length > 0 ? (
            <ProofGallery completion={completion} />
          ) : (
            <p className="flex items-center gap-2 rounded-sm border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              <ImageIcon className="size-4" aria-hidden="true" />
              {plural(completion.photoCount, "photo")}, private
            </p>
          )}
        </section>
      )}

      {viewer.canOffer && (
        <OfferVolunteerDialog
          mission={mission}
          open={dialog === "offer"}
          onClose={() => setDialog(null)}
        />
      )}
      {viewer.canComplete && (
        <CompleteMissionDialog
          mission={mission}
          open={dialog === "complete"}
          onClose={() => setDialog(null)}
        />
      )}
      <CancelPortionDialog
        missionId={dialog === "cancel" ? mission.id : null}
        portion={amount}
        contributor={mission.contributor.name}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

/** The signed-in volunteer's own open offer on this mission. */
function OfferBanner({ offerId }: { offerId: string }) {
  const answer = useAnswerOffer();

  async function reply(choice: "accept" | "decline") {
    try {
      await answer.mutateAsync({ offerId, answer: choice });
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
    <div className="flex flex-wrap items-start gap-3 rounded-sm border border-primary/45 bg-primary/5 px-4 py-3">
      <HandHelpingIcon
        className="mt-0.5 size-5 shrink-0 text-primary"
        aria-hidden="true"
      />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <b className="text-sm font-semibold">You&apos;re asked to join</b>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          className="rounded-sm"
          disabled={answer.isPending}
          onClick={() => reply("accept")}
        >
          {answer.isPending && answer.variables?.answer === "accept" && (
            <Loader2Icon
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          )}
          Join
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
      </div>
    </div>
  );
}
