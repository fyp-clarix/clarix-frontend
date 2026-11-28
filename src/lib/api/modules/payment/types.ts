import type { paths } from "../../schema";
import type { Json } from "../../types";

type OnRamp = paths["/api/v1/wallets/me/on-ramp"]["post"];
type OffRamp = paths["/api/v1/wallets/me/off-ramp"]["post"];

/** A new Transak order and its widget link: single use, and it expires at `widgetUrlExpiresAt` (about 5 minutes). */
export type RampSession = Json<OnRamp["responses"][201]>;
export type StartOnRampBody = Json<OnRamp["requestBody"]>;
export type StartOffRampBody = Json<OffRamp["requestBody"]>;
