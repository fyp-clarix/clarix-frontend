import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ListPublicLedgerParams, PublicLedger } from "./types";

// ReportModule: PublicReportController (/public/ledger). Signed out; at most 100 per page, cached for a minute.

// Accepted stock assignments, completed missions and confirmed donations from the activity log, newest first.
export async function listPublicLedger({ action, page = 1, pageSize = 20 }: ListPublicLedgerParams = {}): Promise<PublicLedger> {
  return unwrap(await api.GET("/api/v1/public/ledger", { params: { query: { action, limit: pageSize, offset: (page - 1) * pageSize } } }));
}
