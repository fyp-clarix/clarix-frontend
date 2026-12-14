import type { paths } from "../../schema";
import type { Json } from "../../types";

type ListInventory = paths["/api/v1/organizations/{orgId}/inventory"]["get"];
type CreateInventory = paths["/api/v1/organizations/{orgId}/inventory"]["post"];
type AddSite = paths["/api/v1/organizations/{orgId}/sites"]["post"];
type UpdateInventory = paths["/api/v1/organizations/{orgId}/inventory/{inventoryId}"]["patch"];

export type InventoryList = Json<ListInventory["responses"][200]>;
/** Quantities and the alert level are decimal strings with up to 3 places; never convert them to numbers. */
export type InventoryItem = InventoryList["items"][number];
export type CreateInventoryBody = Json<CreateInventory["requestBody"]>;
export type AddSiteBody = Json<AddSite["requestBody"]>;
export type UpdateInventoryBody = Json<UpdateInventory["requestBody"]>;

export type ListInventoryParams = NonNullable<ListInventory["parameters"]["query"]>;
