import type { ListAccountsParams } from "./modules/account/types";
import type { ListEventsParams, ListParticipationsParams } from "./modules/event/types";
import type { ListInventoryParams } from "./modules/inventory/types";
import type { ListMembersParams } from "./modules/membership/types";
import type { ListPublicAppealsParams, ListPublicEventsParams, ListRequestsParams } from "./modules/request/types";
import type { DirectoryParams, ListApplicationsParams } from "./modules/organization/types";
import type { ListEventAssignmentsParams } from "./modules/event-assignment/types";
import type { ListMissionsParams } from "./modules/mission/types";
import type { ListMyVolunteerAssignmentsParams } from "./modules/volunteer-assignment/types";
import type { ListMyDonationsParams } from "./modules/donation/types";
import type { ListAnchorBatchesParams, ListMoneyTrailParams } from "./modules/audit/types";
import type { ListPublicLedgerParams } from "./modules/report/types";
import type { ListNotificationsParams } from "./modules/notification/types";
import type { ListAgentActionsParams, ListRecommendationsParams } from "./modules/agent/types";

// Invalidate a group by its `all` key, e.g. queryKeys.account.all after a suspension.
export const queryKeys = {
  system: {
    all: ["system"] as const,
    health: () => [...queryKeys.system.all, "health"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },
  account: {
    all: ["account"] as const,
    list: (params: ListAccountsParams = {}) => [...queryKeys.account.all, "list", params] as const,
    counts: () => [...queryKeys.account.all, "counts"] as const,
  },
  organization: {
    all: ["organization"] as const,
    list: (params: DirectoryParams = {}) => [...queryKeys.organization.all, "list", params] as const,
    mine: () => [...queryKeys.organization.all, "mine"] as const,
    applications: (params: ListApplicationsParams = {}) => [...queryKeys.organization.all, "applications", params] as const,
  },
  // Scoped by organization, so one organization's cached data never shows in another's workspace.
  membership: {
    all: (orgId: string) => ["membership", orgId] as const,
    list: (orgId: string, params: ListMembersParams = {}) => [...queryKeys.membership.all(orgId), "list", params] as const,
  },
  inventory: {
    all: (orgId: string) => ["inventory", orgId] as const,
    list: (orgId: string, params: ListInventoryParams = {}) => [...queryKeys.inventory.all(orgId), "list", params] as const,
    sites: (orgId: string) => [...queryKeys.inventory.all(orgId), "sites"] as const,
  },
  // One group, so accepting or declining refreshes the admin list, the event pages and the invitations together.
  event: {
    all: ["event"] as const,
    list: (params: ListEventsParams = {}) => [...queryKeys.event.all, "list", params] as const,
    detail: (eventId: string) => [...queryKeys.event.all, "detail", eventId] as const,
    participations: (orgId: string, params: ListParticipationsParams = {}) => [...queryKeys.event.all, "participations", orgId, params] as const,
  },
  // One group with the public view, so a request edit also refreshes the public event page.
  request: {
    all: ["request"] as const,
    mine: (params: ListRequestsParams = {}) => [...queryKeys.request.all, "mine", params] as const,
    organization: (orgId: string, params: ListRequestsParams = {}) => [...queryKeys.request.all, "organization", orgId, params] as const,
    detail: (requestId: string) => [...queryKeys.request.all, "detail", requestId] as const,
    publicEvents: (params: ListPublicEventsParams = {}) => [...queryKeys.request.all, "public-events", params] as const,
    publicEvent: (eventId: string) => [...queryKeys.request.all, "public-event", eventId] as const,
    featured: () => [...queryKeys.request.all, "featured"] as const,
    places: () => [...queryKeys.request.all, "places"] as const,
    publicAppeals: (params: ListPublicAppealsParams = {}) => [...queryKeys.request.all, "public-appeals", params] as const,
    publicAppeal: (appealId: string) => [...queryKeys.request.all, "public-appeal", appealId] as const,
  },
  // Proposals of event stock: the lead's list per event and the owner's list across events.
  eventAssignment: {
    all: (orgId: string) => ["eventAssignment", orgId] as const,
    event: (orgId: string, eventId: string, params: ListEventAssignmentsParams = {}) => [...queryKeys.eventAssignment.all(orgId), "event", eventId, params] as const,
    owner: (orgId: string, params: ListEventAssignmentsParams = {}) => [...queryKeys.eventAssignment.all(orgId), "owner", params] as const,
  },
  // One group, so any mission change refreshes the mission page, the workspace lists and the request's portions together.
  mission: {
    all: ["mission"] as const,
    detail: (missionId: string) => [...queryKeys.mission.all, "detail", missionId] as const,
    portions: (missionId: string) => [...queryKeys.mission.all, "portions", missionId] as const,
    organization: (orgId: string, params: ListMissionsParams = {}) => [...queryKeys.mission.all, "organization", orgId, params] as const,
    event: (orgId: string, eventId: string, params: ListMissionsParams = {}) => [...queryKeys.mission.all, "event", orgId, eventId, params] as const,
    request: (requestId: string) => [...queryKeys.mission.all, "request", requestId] as const,
  },
  // The signed-in account's own offers.
  volunteer: {
    all: ["volunteer"] as const,
    mine: (params: ListMyVolunteerAssignmentsParams = {}) => [...queryKeys.volunteer.all, "mine", params] as const,
  },
  // Custodied wallets. The organization's is scoped by orgId, like every organization-owned key.
  wallet: {
    all: ["wallet"] as const,
    mine: () => [...queryKeys.wallet.all, "mine"] as const,
    organization: (orgId: string) => [...queryKeys.wallet.all, "organization", orgId] as const,
  },
  // One Transak order, followed from start until it settles.
  providerOrder: {
    all: ["providerOrder"] as const,
    detail: (orderId: string) => [...queryKeys.providerOrder.all, "detail", orderId] as const,
  },
  // The signed-in account's own donations.
  donation: {
    all: ["donation"] as const,
    mine: (params: ListMyDonationsParams = {}) => [...queryKeys.donation.all, "mine", params] as const,
    detail: (donationId: string) => [...queryKeys.donation.all, "detail", donationId] as const,
  },
  // The public record on /transparency: the money trail (S7), the activity ledger, its blockchain batches and proofs.
  transparency: {
    all: ["transparency"] as const,
    moneyTrail: (params: ListMoneyTrailParams = {}) => [...queryKeys.transparency.all, "money-trail", params] as const,
    ledger: (params: ListPublicLedgerParams = {}) => [...queryKeys.transparency.all, "ledger", params] as const,
    batches: (params: ListAnchorBatchesParams = {}) => [...queryKeys.transparency.all, "batches", params] as const,
    proof: (activityId: string) => [...queryKeys.transparency.all, "proof", activityId] as const,
  },
  // S8 reports: snapshots, refetched when a page opens them again.
  report: {
    all: ["report"] as const,
    event: (orgId: string, eventId: string) => [...queryKeys.report.all, "event", orgId, eventId] as const,
    adminEvent: (eventId: string) => [...queryKeys.report.all, "admin-event", eventId] as const,
    contribution: (orgId: string) => [...queryKeys.report.all, "contribution", orgId] as const,
    inventory: (orgId: string) => [...queryKeys.report.all, "inventory", orgId] as const,
    statement: (orgId: string | null) => [...queryKeys.report.all, "statement", orgId ?? "mine"] as const,
    publicEvent: (eventId: string) => [...queryKeys.report.all, "public-event", eventId] as const,
    organization: (orgId: string) => [...queryKeys.report.all, "organization", orgId] as const,
    leaderboard: (params: object, signedIn: boolean) => [...queryKeys.report.all, "leaderboard", signedIn ? "member" : "public", params] as const,
  },
  // The signed-in account's notifications (S8); live pushes keep them current.
  notification: {
    all: ["notification"] as const,
    list: (params: ListNotificationsParams = {}) => [...queryKeys.notification.all, "list", params] as const,
    unreadCount: () => [...queryKeys.notification.all, "unread-count"] as const,
  },
  copilot: {
    all: ["copilot"] as const,
    threads: () => [...queryKeys.copilot.all, "threads"] as const,
    messages: (threadId: string) => [...queryKeys.copilot.all, "messages", threadId] as const,
    action: (actionId: string) => [...queryKeys.copilot.all, "action", actionId] as const,
  },
  recommendation: {
    all: ["recommendation"] as const,
    list: (params: ListRecommendationsParams = {}) => [...queryKeys.recommendation.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.recommendation.all, "detail", id] as const,
  },
  agentAction: {
    all: ["agent-action"] as const,
    list: (params: ListAgentActionsParams = {}) => [...queryKeys.agentAction.all, "list", params] as const,
  },
  urgency: {
    all: ["urgency"] as const,
    event: (eventId: string) => [...queryKeys.urgency.all, "event", eventId] as const,
    appeals: () => [...queryKeys.urgency.all, "appeals"] as const,
  },
  briefing: {
    all: ["briefing"] as const,
    event: (eventId: string) => [...queryKeys.briefing.all, eventId] as const,
  },
  // Seeded reference data that doesn't change while the app runs.
  lookup: {
    all: ["lookup"] as const,
    categories: () => [...queryKeys.lookup.all, "categories"] as const,
    locations: () => [...queryKeys.lookup.all, "locations"] as const,
  },
};
