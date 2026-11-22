import { api } from "../../client";
import { unwrap } from "../../errors";
import type { CategoryList, LocationList } from "./types";

// LookupController: public seeded reference data, no session needed.

// Active resource categories, FUNDS included; inventory forms filter FUNDS out.
export async function listCategories(): Promise<CategoryList> {
  return unwrap(await api.GET("/api/v1/categories"));
}

export async function listLocations(): Promise<LocationList> {
  return unwrap(await api.GET("/api/v1/locations"));
}
