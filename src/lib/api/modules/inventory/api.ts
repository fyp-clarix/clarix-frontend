import { api } from "../../client";
import { unwrap } from "../../errors";
import type { CreateInventoryBody, InventoryItem, InventoryList, ListInventoryParams, UpdateInventoryBody } from "./types";

// InventoryController (/organizations/{orgId}/inventory). Any active member reads; ORG_ADMIN,
// LEAD_COORDINATOR and COORDINATOR write. A non-member or STAFF writing gets ApiError 403.

// Every row of the organization, not a page; optionally one category.
export async function listInventory(orgId: string, query: ListInventoryParams = {}): Promise<InventoryList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/inventory", { params: { path: { orgId }, query } }));
}

// Throws ApiError 400 "Unknown category", "Funds are not inventory stock", "Unit must be one of: …" or
// "Unknown location", and 409 for a second row with the same name, category, unit and location.
export async function createInventory(orgId: string, body: CreateInventoryBody): Promise<InventoryItem> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/inventory", { params: { path: { orgId } }, body }));
}

// Changes the quantity, the alert level (null clears it) or both.
// Throws ApiError 409 if someone else changed the row since it was read.
export async function updateInventory(orgId: string, inventoryId: string, body: UpdateInventoryBody): Promise<InventoryItem> {
  return unwrap(
    await api.PATCH("/api/v1/organizations/{orgId}/inventory/{inventoryId}", { params: { path: { orgId, inventoryId } }, body }),
  );
}
