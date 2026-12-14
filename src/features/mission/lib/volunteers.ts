import type { Mission } from "@/lib/api";
import { plural } from "@/lib/quantity";

/** How many volunteers have accepted, against the cap when the portion has one (a "person" service portion). */
export function volunteerCount(
  mission: Pick<Mission, "volunteers" | "volunteerCap">,
): string {
  const accepted = mission.volunteers.filter(
    (v) => v.status === "ACCEPTED",
  ).length;
  const offered = mission.volunteers.filter(
    (v) => v.status === "OFFERED",
  ).length;
  const base =
    mission.volunteerCap !== null
      ? `${accepted} of ${plural(mission.volunteerCap, "volunteer")} accepted`
      : `${plural(accepted, "volunteer")} accepted`;
  return offered ? `${base} · ${offered} offered` : base;
}

/** A capped portion with every place taken. The server refuses more offers then. */
export const isFull = (mission: Pick<Mission, "volunteers" | "volunteerCap">) =>
  mission.volunteerCap !== null &&
  mission.volunteers.filter((v) => v.status === "ACCEPTED").length >=
    mission.volunteerCap;
