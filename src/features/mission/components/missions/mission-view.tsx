"use client";

import { useCopilotDialog } from "@/hooks/use-copilot-dialog";
import { usePageContext } from "@/hooks/use-page-context";
import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { BackLink } from "@/components/layout/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { ApiError, errorMessage, type Mission } from "@/lib/api";
import { dateFormat, dateTimeFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import {
  CameraIcon,
  HandHelpingIcon,
  ImageIcon,
  Loader2Icon,
  UserPlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PROOF_LABEL, VOLUNTEER_STATUS } from "../../constants";
import { portion } from "../../lib/units";
import { isFull, volunteerCount } from "../../lib/volunteers";
import { useMission } from "../../queries/missions";
import { useAnswerOffer } from "../../queries/volunteer";
import { CancelPortionDialog } from "../dialogs/cancel-portion-dialog";
import { CompleteMissionDialog } from "../dialogs/complete-mission-dialog";
import { OfferVolunteerDialog } from "../dialogs/offer-volunteer-dialog";
import { MissionDetailsCard } from "./mission-details-card";
import { MissionRouteMap } from "./mission-route-map";
import { RequestProgress } from "./request-progress";
import { ProofGallery } from "./proof-gallery";

/**
 * /missions/[missionId]: one accepted portion for the people linked to it. On the left, the viewer's own offer, the
 * details card (status, steps, route, cancel) and the volunteers; the route map, what is carried, proof and history
 * are the page. Every action comes from the response's
 * `viewer` flags, never from roles worked out here; the backend checks each one again.
 */
export function MissionView() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start px-5 pt-26 pb-16">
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
  useCopilotDialog(
    "complete-mission",
    dialog === "complete",
    shown?.viewer.canComplete ? () => setDialog("complete") : undefined,
  );
  useCopilotDialog(
    "offer-volunteer",
    dialog === "offer",
    shown?.viewer.canOffer ? () => setDialog("offer") : undefined,
  );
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
  const cancelled = mission.status === "CANCELLED";
  const offered = viewer.myOffer?.status === "OFFERED" ? viewer.myOffer : null;

  return (
    <div className="grid gap-6">
      <BackLink
        fallback="/home"
        label="Back"
        className="-ml-0.5 justify-self-start"
      />

      <h1 className="flex flex-wrap items-center gap-x-3 gap-y-2 font-heading text-[clamp(1.9rem,4.2vw,2.75rem)] leading-[0.95] font-extrabold text-balance text-foreground uppercase">
        <CategoryChip code={mission.item.category.code} />
        <span className="min-w-0">
          {amount} · {mission.item.description}
        </span>
      </h1>

      {/* Where it stands and what happened sit on the left; the route, the goods with who carries them, and proof are the page. */}
      <div className="grid gap-6 lg:grid-cols-[23rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[26rem_minmax(0,1fr)]">
        <aside className="grid content-start gap-6">
          {offered && (
            <OfferCard offerId={offered.id} from={mission.contributor.name} />
          )}

          <MissionDetailsCard
            mission={mission}
            onCancel={viewer.canCancel ? () => setDialog("cancel") : undefined}
          />

          <section aria-labelledby="history-heading" className={card}>
            <h2 id="history-heading" className={cardTitle}>
              History
            </h2>
            <ol className="grid divide-y divide-border">
              {historyOf(mission).map((h) => (
                <li
                  key={h.key}
                  className="grid gap-0.5 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="text-sm font-medium">{h.text}</span>
                  <time
                    dateTime={h.at}
                    className="font-mono text-[11px] text-muted-foreground"
                  >
                    {dateTimeFormat.format(new Date(h.at))}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </aside>

        <div className="grid min-w-0 content-start gap-6">
          <MissionRouteMap mission={mission} />

          <section aria-labelledby="carried-heading" className={card}>
            <h2 id="carried-heading" className={cardTitle}>
              What is being carried
            </h2>
            <div className="overflow-x-auto rounded-sm border border-border">
              <table className="w-full min-w-[18rem] text-left text-sm">
                <thead className="bg-muted/60 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Item</th>
                    <th className="px-3 py-2 font-semibold">Category</th>
                    <th className="px-3 py-2 font-semibold">Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border align-top">
                    <td className="px-3 py-2.5 font-medium">
                      {mission.item.description}
                    </td>
                    <td className="px-3 py-2.5">
                      {mission.item.category.name}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      {amount}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="grid gap-3 rounded-sm border border-border p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid gap-0.5">
                  <h3
                    id="volunteers-heading"
                    className="font-mono text-[11px] font-semibold tracking-[0.12em] text-foreground uppercase"
                  >
                    Volunteers carrying it
                  </h3>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {volunteerCount(mission)}
                  </p>
                </div>
                {viewer.canOffer && (
                  <Button
                    size="sm"
                    className="rounded-sm"
                    disabled={isFull(mission)}
                    title={isFull(mission) ? "Every place is taken" : undefined}
                    onClick={() => setDialog("offer")}
                  >
                    <UserPlusIcon aria-hidden="true" />
                    {isFull(mission) ? "Full" : "Add volunteer"}
                  </Button>
                )}
              </div>
              {mission.volunteers.length === 0 ? (
                <p className="rounded-sm border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
                  No one has been offered this mission yet.
                </p>
              ) : (
                <ul className="grid divide-y divide-border">
                  {mission.volunteers.map((v) => (
                    <li
                      key={v.id}
                      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <EntityAvatar
                        url={v.avatarUrl}
                        id={v.membershipId}
                        name={v.displayName}
                        size={30}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {v.displayName}
                        </span>
                        <span className="block font-mono text-[11px] text-muted-foreground tabular-nums">
                          {v.acceptedAt
                            ? `Accepted ${dateFormat.format(new Date(v.acceptedAt))}`
                            : `Offered ${dateFormat.format(new Date(v.offeredAt))}`}
                        </span>
                      </span>
                      <StatusLabel status={VOLUNTEER_STATUS[v.status]} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <RequestProgress mission={mission} />
          </section>

          <section aria-labelledby="proof-heading" className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="proof-heading" className={cardTitle}>
                Proof of delivery
              </h2>
              {completion && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {portion(completion.claimedQuantity, mission.item.unit)} ·{" "}
                  {dateFormat.format(new Date(completion.submittedAt))} ·{" "}
                  {PROOF_LABEL}
                </span>
              )}
            </div>
            {completion ? (
              viewer.canSeePhotos && completion.photos.length > 0 ? (
                <ProofGallery completion={completion} />
              ) : (
                <p className="flex items-center gap-2 rounded-sm border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
                  <ImageIcon className="size-4" aria-hidden="true" />
                  {plural(completion.photoCount, "photo")}, private
                </p>
              )
            ) : viewer.canComplete ? (
              <div className="grid gap-3">
                <p className="text-sm text-muted-foreground">
                  Add 1 to 5 photos taken at the drop-off. Only the requester,
                  the organizations in the event and the admin can see them; the
                  public sees a labelled count.
                </p>
                <Button
                  className="w-max rounded-sm"
                  onClick={() => setDialog("complete")}
                >
                  <CameraIcon aria-hidden="true" />
                  Mark delivered
                </Button>
              </div>
            ) : (
              <p className="rounded-sm border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
                {cancelled
                  ? "This mission was cancelled before delivery."
                  : "No proof yet. The contributor adds photos at the drop-off."}
              </p>
            )}
          </section>
        </div>
      </div>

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

const card = "grid gap-3.5 rounded-md border border-border bg-card p-4 sm:p-5";
const cardTitle =
  "font-heading text-xl leading-none font-extrabold text-foreground uppercase";

/** What the mission's own dates say happened, newest first. */
function historyOf(mission: Mission) {
  const rows: { key: string; at: string; text: string }[] = [
    {
      key: "created",
      at: mission.createdAt,
      text: `${mission.contributor.name} accepted the allocation`,
    },
  ];
  for (const v of mission.volunteers) {
    rows.push({
      key: `offer-${v.id}`,
      at: v.offeredAt,
      text: `${v.displayName} was offered a place`,
    });
    if (v.acceptedAt)
      rows.push({
        key: `accept-${v.id}`,
        at: v.acceptedAt,
        text: `${v.displayName} accepted the offer`,
      });
  }
  if (mission.completion)
    rows.push({
      key: "proof",
      at: mission.completion.submittedAt,
      text: `${mission.contributor.name} marked it delivered with ${plural(mission.completion.photoCount, "photo")}`,
    });
  if (mission.commitment.cancelledAt)
    rows.push({
      key: "cancelled",
      at: mission.commitment.cancelledAt,
      text: "Mission cancelled",
    });
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

/** The signed-in volunteer's own open offer on this mission. */
function OfferCard({ offerId, from }: { offerId: string; from: string }) {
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
    <section
      aria-label="Your offer"
      className={cn(card, "border-primary/45 bg-primary/5")}
    >
      <h2 className={cn(cardTitle, "flex items-center gap-2")}>
        <HandHelpingIcon className="size-5 text-primary" aria-hidden="true" />
        Your offer
      </h2>
      <p className="text-sm text-muted-foreground">
        {from} offered you a place on this mission.
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="rounded-sm"
          disabled={answer.isPending}
          onClick={() => reply("decline")}
        >
          Decline
        </Button>
        <Button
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
          Accept
        </Button>
      </div>
    </section>
  );
}
