import { api } from "../../client";
import { unwrap } from "../../errors";
import type { ListMoneyTrailParams, MoneyTrailPage } from "./types";

// AuditModule: PublicMoneyTrailController (/public/money-trail). Signed out; at most 100 per page.

// Where donated TRNSK went (S7): each confirmed donation and each recipient's cash-out, with its Sepolia transaction.
export async function listMoneyTrail({ page = 1, pageSize = 20 }: ListMoneyTrailParams = {}): Promise<MoneyTrailPage> {
  return unwrap(await api.GET("/api/v1/public/money-trail", { params: { query: { limit: pageSize, offset: (page - 1) * pageSize } } }));
}
