"use client";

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
import { CameraIcon, CircleXIcon, HandHelpingIcon, ImageIcon, Loader2Icon, MapPinIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { MISSION_STATUS, PROOF_LABEL } from "../../constants";
import { portion } from "../../lib/units";
import { isFull, volunteerCount } from "../../lib/volunteers";
import { useMission } from "../../queries/missions";
import { useAnswerOffer } from "../../queries/volunteer";
import { CancelPortionDialog } from "../dialogs/cancel-portion-dialog";
import { CompleteMissionDialog } from "../dialogs/complete-mission-dialog";
import { OfferVolunteerDialog } from "../dialogs/offer-volunteer-dialog";
import { RequestProgress } from "./request-progress";
import { ProofGallery } from "./proof-gallery";
import { VolunteersList } from "./volunteers-list";

const label = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";
const sectionHeading = "font-heading text-2xl leading-none font-extrabold text-foreground uppercase";

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5 bg-card px-4 py-3">
      <span className={label}>{title}</span>
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">{children}</div>
    </div>
  );
}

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
  const [dialog, setDialog] = useState<"offer" | "complete" | "cancel" | null>(null);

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
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="grid max-w-md gap-3 pt-6">
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">{missing ? "Mission not found" : "Couldn't load this mission"}</h1>
        {missing ? (
          <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or you&apos;re not linked to it.</p>
        ) : (
          <Button variant="outline" size="sm" className="justify-self-start rounded-sm" onClick={() => query.refetch()}>
            Retry
          </Button>
        )}
        <Link href="/home" className={cn(buttonVariants({ variant: "outline" }), "justify-self-start rounded-sm")}>
          Go home
        </Link>
      </div>
    );
  }

  const mission = query.data;
  const { viewer, completion } = mission;
  const amount = portion(mission.commitment.acceptedQuantity, mission.item.unit);

  return (
    <div className="grid gap-7">
      <div className="grid gap-2">
        <BackLink fallback="/home" label="Back" className="-ml-0.5 justify-self-start" />
        <p className="truncate text-xs text-muted-foreground">
          <Link href={`/events/${mission.event.id}`} className="underline decoration-border underline-offset-4 hover:text-foreground">
            {mission.event.title}
          </Link>{" "}
          · {mission.request.title}
        </p>
      </div>

      {viewer.myOffer?.status === "OFFERED" && <OfferBanner offerId={viewer.myOffer.id} />}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="grid min-w-0 gap-5">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div className="grid gap-2">
              <span className={label}>Mission</span>
              <h1 className="font-heading text-[clamp(2rem,4.5vw,2.8rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
                {mission.item.description} · {amount}
              </h1>
            </div>
            <StatusLabel status={MISSION_STATUS[mission.status]} />
          </header>
          <RequestProgress mission={mission} />
          <div className="grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-2">
            <Fact title="Contributor">
              <OrgLink id={mission.contributor.id}>
                <EntityAvatar url={mission.contributor.logoUrl} id={mission.contributor.id} name={mission.contributor.name} size={26} kind="organization" />
                <span className="min-w-0">{mission.contributor.name}</span>
              </OrgLink>
            </Fact>
            <Fact title="Item">
              <CategoryChip code={mission.item.category.code} size="sm" />
              <span className="min-w-0">
                {mission.item.category.name}
                <span className="block text-xs font-normal text-muted-foreground">{amount} of this request&apos;s item</span>
              </span>
            </Fact>
            <Fact title="Request">
              {/* The event page's request window: anyone can open it; the manage page is the requester's alone. */}
              <Link href={`/events/${mission.eventId}?request=${mission.request.id}`} className="min-w-0 underline decoration-border underline-offset-4 hover:decoration-foreground">
                {mission.request.title}
              </Link>
            </Fact>
            <Fact title="Place">
              <MapPinIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0">
                {mission.request.location.name}
                <span className="block text-xs font-normal text-muted-foreground">{mission.request.location.publicAddress}</span>
              </span>
            </Fact>
          </div>
        </div>

        <aside className="grid gap-2.5 rounded-sm border border-border bg-card p-4" aria-label="Actions">
          <span className={label}>Actions</span>
          {viewer.canComplete && (
            <Button className="rounded-sm" onClick={() => setDialog("complete")}>
              <CameraIcon aria-hidden="true" />
              Mark complete with photos
            </Button>
          )}
          {viewer.canOffer && (
            <Button variant={viewer.canComplete ? "outline" : "default"} className="rounded-sm" disabled={isFull(mission)} onClick={() => setDialog("offer")}>
              <UserPlusIcon aria-hidden="true" />
              Offer to volunteer
            </Button>
          )}
          {viewer.canCancel && (
            <Button variant="outline" className="rounded-sm text-destructive" onClick={() => setDialog("cancel")}>
              <CircleXIcon aria-hidden="true" />
              Cancel portion
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            {viewer.canOffer && isFull(mission)
              ? "Every volunteer place is taken."
              : viewer.canComplete || viewer.canOffer || viewer.canCancel
                ? volunteerCount(mission)
                : mission.status === "COMPLETED"
                  ? "This portion is complete."
                  : mission.status === "CANCELLED"
                    ? "This portion was cancelled."
                    : viewer.myOffer?.status === "OFFERED"
                      ? "Answer the offer to take part."
                      : "Nothing for you to do here."}
          </p>
        </aside>
      </div>

      {mission.status === "CANCELLED" && (
        <div className="flex gap-3 rounded-sm border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm" role="status">
          <CircleXIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <div className="grid gap-1">
            <b className="font-semibold">Cancelled{mission.commitment.cancelledAt && ` ${dateFormat.format(new Date(mission.commitment.cancelledAt))}`}</b>
            {mission.commitment.cancellationReason && <span>&ldquo;{mission.commitment.cancellationReason}&rdquo;</span>}
            <span className="text-xs text-muted-foreground">The {amount} went back to the contributor&apos;s event stock, and the item needs them again.</span>
          </div>
        </div>
      )}

      <section aria-labelledby="volunteers-heading" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="volunteers-heading" className={sectionHeading}>
            Volunteers
          </h2>
          <span className="text-xs text-muted-foreground">{volunteerCount(mission)}</span>
        </div>
        <VolunteersList volunteers={mission.volunteers} />
      </section>

      {completion && (
        <section aria-labelledby="completion-heading" className="grid gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="completion-heading" className={sectionHeading}>
                Completion
              </h2>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Submitted {dateFormat.format(new Date(completion.submittedAt))} · {portion(completion.claimedQuantity, mission.item.unit)}
              </p>
            </div>
            <span className="rounded-full border border-dashed border-border px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">{PROOF_LABEL}</span>
          </div>
          {viewer.canSeePhotos && completion.photos.length > 0 ? (
            <>
              <ProofGallery completion={completion} />
              <p className="text-xs text-muted-foreground">
                Seen only by the requester, the contributing organization and the accepted volunteers. The contributor submitted these; they aren&apos;t independently verified.
              </p>
            </>
          ) : (
            <p className="flex flex-wrap items-center gap-2 rounded-sm border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              <ImageIcon className="size-4" aria-hidden="true" />
              {plural(completion.photoCount, "photo")} · {PROOF_LABEL}. Only the requester, the contributor and its accepted volunteers see them.
            </p>
          )}
        </section>
      )}

      {viewer.canOffer && <OfferVolunteerDialog mission={mission} open={dialog === "offer"} onClose={() => setDialog(null)} />}
      {viewer.canComplete && <CompleteMissionDialog mission={mission} open={dialog === "complete"} onClose={() => setDialog(null)} />}
      <CancelPortionDialog missionId={dialog === "cancel" ? mission.id : null} portion={amount} contributor={mission.contributor.name} onClose={() => setDialog(null)} />
    </div>
  );
}

/** The signed-in volunteer's own open offer on this mission. */
function OfferBanner({ offerId }: { offerId: string }) {
  const answer = useAnswerOffer();

  async function reply(choice: "accept" | "decline") {
    try {
      await answer.mutateAsync({ offerId, answer: choice });
      toast.success(choice === "accept" ? "Offer accepted. You're on this mission." : "Offer declined.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't answer the offer. Try again."));
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-3 rounded-sm border border-primary/45 bg-primary/5 px-4 py-3">
      <HandHelpingIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <b className="text-sm font-semibold">You&apos;re offered this mission</b>
        <span className="text-xs text-muted-foreground">Accepting lets you mark it complete with photos once it&apos;s delivered.</span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" className="rounded-sm" disabled={answer.isPending} onClick={() => reply("accept")}>
          {answer.isPending && answer.variables?.answer === "accept" && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
          Accept offer
        </Button>
        <Button size="sm" variant="outline" className="rounded-sm" disabled={answer.isPending} onClick={() => reply("decline")}>
          Decline
        </Button>
      </div>
    </div>
  );
}
