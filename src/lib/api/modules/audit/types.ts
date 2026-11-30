import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListMoneyTrail = paths["/api/v1/public/money-trail"]["get"];

/** Confirmed donations and recipients' cash-outs, newest first. On-ramps and donors never appear. */
export type MoneyTrailPage = Json<ListMoneyTrail["responses"][200]>;
export type MoneyTrailEntry = MoneyTrailPage["items"][number];
export type MoneyTrailDonation = Extract<MoneyTrailEntry, { kind: "DONATION" }>;
export type MoneyTrailCashOut = Extract<MoneyTrailEntry, { kind: "CASH_OUT" }>;
/** "MEMBER" (never named) or the organization, with its name and logo. */
export type MoneyTrailParty = MoneyTrailDonation["recipient"];

export type ListMoneyTrailParams = { page?: number; pageSize?: number };

type ListBatches = paths["/api/v1/public/audit/batches"]["get"];
type ActivityProofOp = paths["/api/v1/public/audit/activities/{activityId}"]["get"];

/** Batches of activity-log records whose Merkle root was written to the ClarixAnchor contract, newest first. */
export type AnchorBatchPage = Json<ListBatches["responses"][200]>;
export type AnchorBatch = AnchorBatchPage["items"][number];
/** A public record's published fields, digests and Merkle proof; `anchor` is null until its batch is on-chain. */
export type ActivityProof = Json<ActivityProofOp["responses"][200]>;
export type ListAnchorBatchesParams = { page?: number; pageSize?: number };
