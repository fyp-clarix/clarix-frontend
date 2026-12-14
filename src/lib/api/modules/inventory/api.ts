import { api } from "../../client";
import { imageBody, type UploadedImage } from "../../upload";
import { unwrap } from "../../errors";
import type { AddSiteBody, CreateInventoryBody, InventoryItem, InventoryList, ListInventoryParams, UpdateInventoryBody } from "./types";
import type { Location, LocationList } from "../lookup/types";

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

// ORG_ADMIN, LEAD_COORDINATOR or COORDINATOR (403 for STAFF); 404 for another organization's row.
// An approximate photo is enough: it helps people recognise the item.
export async function uploadImage(orgId: string, inventoryId: string, file: File): Promise<UploadedImage> {
  return unwrap(
    await api.PUT("/api/v1/organizations/{orgId}/inventory/{inventoryId}/image", { params: { path: { orgId, inventoryId } }, ...imageBody(file) }),
  );
}

export async function removeImage(orgId: string, inventoryId: string): Promise<void> {
  unwrap(await api.DELETE("/api/v1/organizations/{orgId}/inventory/{inventoryId}/image", { params: { path: { orgId, inventoryId } } }));
}

// The organization's own sites (2026-12-14), declared when it applied or added later: where its stock is held. Any
// active member reads.
export async function listSites(orgId: string): Promise<LocationList> {
  return unwrap(await api.GET("/api/v1/organizations/{orgId}/sites", { params: { path: { orgId } } }));
}

// Adds a site (2026-12-14); ORG_ADMIN, LEAD_COORDINATOR and COORDINATOR. 400 for a point outside Malaysia, 409 at ten sites.
export async function addSite(orgId: string, body: AddSiteBody): Promise<Location> {
  return unwrap(await api.POST("/api/v1/organizations/{orgId}/sites", { params: { path: { orgId } }, body }));
}
