import type { paths } from "../../schema";
import type { Json } from "../../types";

export type CategoryList = Json<paths["/api/v1/categories"]["get"]["responses"][200]>;
export type Category = CategoryList["items"][number];
export type LocationList = Json<paths["/api/v1/locations"]["get"]["responses"][200]>;
/** A public Malaysian place with its coordinates; never a household or beneficiary address. */
export type Location = LocationList["items"][number];
