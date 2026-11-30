import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ActivityProof, AnchorBatchPage, ListAnchorBatchesParams, ListMoneyTrailParams, MoneyTrailPage } from "./types";

// AuditModule: PublicMoneyTrailController (/public/money-trail) and PublicAuditController (/public/audit). Signed out;
// at most 100 per page.

// Where donated TRNSK went (S7): each confirmed donation and each recipient's cash-out, with its Sepolia transaction.
export async function listMoneyTrail({ page = 1, pageSize = 20 }: ListMoneyTrailParams = {}): Promise<MoneyTrailPage> {
  return unwrap(await api.GET("/api/v1/public/money-trail", { params: { query: { limit: pageSize, offset: (page - 1) * pageSize } } }));
}

export async function listAnchorBatches({ page = 1, pageSize = 20 }: ListAnchorBatchesParams = {}): Promise<AnchorBatchPage> {
  return unwrap(await api.GET("/api/v1/public/audit/batches", { params: { query: { limit: pageSize, offset: (page - 1) * pageSize } } }));
}

/** 404 for a record that doesn't exist or isn't a public kind. */
export async function getActivityProof(activityId: string): Promise<ActivityProof> {
  return unwrap(await api.GET("/api/v1/public/audit/activities/{activityId}", { params: { path: { activityId } } }));
}
