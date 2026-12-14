import type {
  EventAssignmentStatus,
  MissionStatus,
  MyVolunteerAssignmentStatus,
} from "@/lib/api";

type Status = { label: string; dot: string };

export const MISSION_STATUS: Record<MissionStatus, Status> = {
  CREATED: { label: "Created", dot: "bg-muted-foreground" },
  IN_PROGRESS: { label: "In progress", dot: "bg-chart-3" },
  COMPLETED: { label: "Completed", dot: "bg-chart-2" },
  CANCELLED: { label: "Cancelled", dot: "bg-destructive" },
};

export const ASSIGNMENT_STATUS: Record<EventAssignmentStatus, Status> = {
  PROPOSED: { label: "Waiting for owner", dot: "bg-primary" },
  OWNER_ACCEPTED: { label: "Accepted", dot: "bg-chart-2" },
  OWNER_REJECTED: { label: "Rejected", dot: "bg-destructive" },
  CANCELLED: { label: "Withdrawn", dot: "bg-muted-foreground" },
};

export const VOLUNTEER_STATUS: Record<MyVolunteerAssignmentStatus, Status> = {
  OFFERED: { label: "Offered", dot: "bg-primary" },
  ACCEPTED: { label: "Accepted", dot: "bg-chart-2" },
  DECLINED: { label: "Declined", dot: "bg-muted-foreground" },
  RELEASED: { label: "Released", dot: "bg-muted-foreground" },
};

/** The proposal tabs, in order. Withdrawn is the backend's CANCELLED. */
export const ASSIGNMENT_TABS: readonly EventAssignmentStatus[] = [
  "PROPOSED",
  "OWNER_ACCEPTED",
  "OWNER_REJECTED",
  "CANCELLED",
];

/** The mission list filters: no status means the open ones (CREATED and IN_PROGRESS). */
export const MISSION_FILTERS = [
  { value: "open", label: "Open" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
] as const satisfies readonly {
  value: "open" | MissionStatus;
  label: string;
}[];

/** Always this label: accepted proof is the contributor's own claim, not independent verification. */
export const PROOF_LABEL = "contributor-submitted";

export const PROOF_LIMITS = { minPhotos: 1, maxPhotos: 5 } as const;

export const PAGE_SIZE = 20;
