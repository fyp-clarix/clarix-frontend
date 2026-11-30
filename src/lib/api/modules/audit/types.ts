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
