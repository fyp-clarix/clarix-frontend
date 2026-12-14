import type { paths } from "../../schema";
import type { Json } from "../../types";

type Ledger = paths["/api/v1/public/ledger"]["get"];

/** The public activity ledger: public records newest first, with the whole log's counts per action. */
export type PublicLedger = Json<Ledger["responses"][200]>;
export type PublicLedgerItem = PublicLedger["items"][number];
export type PublicLedgerAction = PublicLedgerItem["action"];

export type ListPublicLedgerParams = { action?: PublicLedgerAction; organizationId?: string; eventId?: string; page?: number; pageSize?: number };

type EventReportOp = paths["/api/v1/organizations/{orgId}/events/{eventId}/report"]["get"];
type ContributionOp = paths["/api/v1/organizations/{orgId}/reports/contribution"]["get"];
type InventoryReportOp = paths["/api/v1/organizations/{orgId}/reports/inventory"]["get"];
type StatementOp = paths["/api/v1/wallets/me/statement"]["get"];
type PublicEventReportOp = paths["/api/v1/public/events/{eventId}/report"]["get"];
type OrganizationProfileOp = paths["/api/v1/public/organizations/{orgId}/profile"]["get"];

// S8 reports: read-only snapshots calculated when opened. Quantities are exact decimal strings, totalled within one
// category and unit only. A count shown as "FEWER_THAN_3" hides a small group of members.

/** R1: the lead's (or the system admin's) coordination picture of one event. */
export type EventReport = Json<EventReportOp["responses"][200]>;
/** R2: an organization's part in every event it took part in. */
export type ContributionReport = Json<ContributionOp["responses"][200]>;
/** R3: an organization's stock, what is low and where it went. */
export type InventoryReport = Json<InventoryReportOp["responses"][200]>;
/** R4: a wallet's statement, personal or an organization's (same shape). */
export type WalletStatement = Json<StatementOp["responses"][200]>;
export type StatementEntry = WalletStatement["entries"][number];
export type StatementKind = StatementEntry["kind"];
/** T1: one event's public transparency report. */
export type PublicEventReport = Json<PublicEventReportOp["responses"][200]>;
/** T2: a verified organization's public profile. */
export type OrganizationProfile = Json<OrganizationProfileOp["responses"][200]>;
/** A count of members, or "FEWER_THAN_3" when the group is small enough to identify someone. */
export type SmallCount = PublicEventReport["money"]["toMembers"]["recipients"];

// The contribution leaderboard (completed contributions only).
type LeaderboardOp = paths["/api/v1/public/leaderboard"]["get"];
export type Leaderboard = Json<LeaderboardOp["responses"][200]>;
export type LeaderboardEntry = Leaderboard["items"][number];
export type LeaderboardContribution = LeaderboardEntry["recent"][number];
export type LeaderboardParams = NonNullable<LeaderboardOp["parameters"]["query"]>;
