import type {
  EventStatus,
  ParticipationRole,
  ParticipationStatus,
} from "@/lib/api";

/** Each status's label and dot colour, as the account and member tables show theirs. */
export const EVENT_STATUS: Record<EventStatus, { label: string; dot: string }> =
  {
    AWAITING_LEAD: { label: "Awaiting lead", dot: "bg-chart-4" },
    ACTIVE: { label: "Active", dot: "bg-chart-2" },
    PAUSED_AWAITING_LEAD: { label: "Paused", dot: "bg-chart-4" },
    RECOVERY: { label: "Recovery", dot: "bg-primary" },
    CLOSED: { label: "Closed", dot: "bg-muted-foreground" },
  };

export const PARTICIPATION_STATUS: Record<
  ParticipationStatus,
  { label: string; dot: string }
> = {
  PENDING: { label: "Invited", dot: "bg-chart-4" },
  ACTIVE: { label: "Taking part", dot: "bg-chart-2" },
  DECLINED: { label: "Declined", dot: "bg-muted-foreground" },
  WITHDRAWN: { label: "Withdrawn", dot: "bg-muted-foreground" },
};

export const PARTICIPATION_ROLE_LABEL: Record<ParticipationRole, string> = {
  LEAD: "Lead",
  PARTICIPANT: "Participant",
};
