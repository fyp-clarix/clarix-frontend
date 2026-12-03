import type { paths } from "../../schema";
import type { Json } from "../../types";

type GetMission = paths["/api/v1/missions/{missionId}"]["get"];
type ListOrganization = paths["/api/v1/organizations/{orgId}/missions"]["get"];
type ListRequest = paths["/api/v1/requests/{requestId}/missions"]["get"];
type Cancel = paths["/api/v1/missions/{missionId}/cancel"]["post"];
type Offer = paths["/api/v1/organizations/{orgId}/missions/{missionId}/volunteers"]["post"];

/** One accepted portion: its commitment, mission, volunteers and outcome. */
export type Mission = Json<GetMission["responses"][200]>;
export type MissionStatus = Mission["status"];
/** What the signed-in account may do with the mission. Convenience only: every route checks again. */
export type MissionViewer = Mission["viewer"];
export type MissionVolunteer = Mission["volunteers"][number];
export type VolunteerStatus = MissionVolunteer["status"];
/** Contributor-submitted proof. `photos` is empty for viewers who may only see the count. */
export type MissionCompletion = NonNullable<Mission["completion"]>;

export type MissionList = Json<ListOrganization["responses"][200]>;
export type RequestMissions = Json<ListRequest["responses"][200]>;
export type CancelMissionBody = Json<Cancel["requestBody"]>;
export type OfferVolunteerBody = Json<Offer["requestBody"]>;
export type OfferedVolunteer = Json<Offer["responses"][201]>;

/** Without a status, the open missions: CREATED and IN_PROGRESS. */
export type ListMissionsParams = { status?: MissionStatus; page?: number; pageSize?: number };

/** A request item split into its portions, for the mission page (GET /missions/{id}/item-portions). */
export type ItemPortions = Json<paths["/api/v1/missions/{missionId}/item-portions"]["get"]["responses"][200]>;
export type ItemPortion = ItemPortions["items"][number];
