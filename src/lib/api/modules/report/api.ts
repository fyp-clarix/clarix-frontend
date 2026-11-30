import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ContributionReport, EventReport, InventoryReport, ListPublicLedgerParams, OrganizationProfile, PublicEventReport, PublicLedger, WalletStatement } from "./types";

// ReportModule (S8): the public ledger and reports (signed out, cached for a minute) and the members-only reports.

// Accepted stock assignments, completed missions and confirmed donations from the activity log, newest first.
export async function listPublicLedger({ action, page = 1, pageSize = 20 }: ListPublicLedgerParams = {}): Promise<PublicLedger> {
  return unwrap(await api.GET("/api/v1/public/ledger", { params: { query: { action, limit: pageSize, offset: (page - 1) * pageSize } } }));
}

// R1. The organization route is for the lead's ORG_ADMIN and LEAD_COORDINATOR; the admin route for the system admin.
export async function getEventReport(orgId: string, eventId: string): Promise<EventReport> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/events/{eventId}/report", { params: { path: { orgId, eventId } } }));
}

export async function getAdminEventReport(eventId: string): Promise<EventReport> {
  return unwrap(await api.GET("/api/v1/admin/events/{eventId}/report", { params: { path: { eventId } } }));
}

// R2: ORG_ADMIN and LEAD_COORDINATOR. R3: every active member.
export async function getContributionReport(orgId: string): Promise<ContributionReport> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/reports/contribution", { params: { path: { orgId } } }));
}

export async function getInventoryReport(orgId: string): Promise<InventoryReport> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/reports/inventory", { params: { path: { orgId } } }));
}

// R4. The organization's statement is for its ORG_ADMIN and LEAD_COORDINATOR. The 200 newest entries.
export async function getMyStatement(): Promise<WalletStatement> {
  return unwrap(await api.GET("/api/v1/wallets/me/statement"));
}

export async function getOrganizationStatement(orgId: string): Promise<WalletStatement> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/wallet/statement", { params: { path: { orgId } } }));
}

// T1 and T2: public, cached for a minute. T1 is a 404 until the event has a lead; T2 a 404 unless verified.
export async function getPublicEventReport(eventId: string): Promise<PublicEventReport> {
  return unwrap(await api.GET("/api/v1/public/events/{eventId}/report", { params: { path: { eventId } } }));
}

export async function getOrganizationProfile(orgId: string): Promise<OrganizationProfile> {
  return unwrap(await api.GET("/api/v1/public/organizations/{orgId}/profile", { params: { path: { orgId } } }));
}
