import type { paths } from "../../schema";
import type { Json } from "../../types";

type Ledger = paths["/api/v1/public/ledger"]["get"];

/** The public activity ledger: public records newest first, with the whole log's counts per action. */
export type PublicLedger = Json<Ledger["responses"][200]>;
export type PublicLedgerItem = PublicLedger["items"][number];
export type PublicLedgerAction = PublicLedgerItem["action"];

export type ListPublicLedgerParams = { action?: PublicLedgerAction; page?: number; pageSize?: number };
