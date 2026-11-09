// TODO(backend): delete this file when wiring and call the endpoints below from query hooks.
// One store, so the inventory overview and its category pages show the same changes.
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { mockCreateStock, MOCK_INVENTORY, mockSetThreshold, mockUpdateQuantity } from "./mock-data";
import type { StockValues } from "../form-schemas";
import type { InventoryItem } from "../types";
import { useMockPreview, useMockRows } from "./use-mock-preview";

let store = MOCK_INVENTORY;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => store;
function commit(next: InventoryItem[]) {
  store = next;
  listeners.forEach((listener) => listener());
}

export function useMockInventory() {
  // TODO(backend): GET /api/v1/organizations/{orgId}/inventory/overview for the map, sites and category cards (every row, not one page).
  // TODO(backend): GET /api/v1/organizations/{orgId}/inventory?categoryId=&locationId=&search=&status=&sort=&limit=&offset= for a category's items.
  const stored = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { state } = useMockPreview();
  const { retry, isLoading, isError } = useMockRows<InventoryItem>([]);
  const rows = isLoading || isError ? undefined : state === "empty" ? [] : stored;

  async function addStock(values: StockValues) {
    // TODO(backend): POST /api/v1/organizations/{orgId}/inventory { name, categoryId, locationId, unit, availableQuantity, lowStockThreshold } → 201 the row.
    // 400 field messages and the 409 for a duplicate are shown by AddStockDialog.
    const created = await mockCreateStock(store, values);
    commit([created, ...store]);
    toast.success("Stock added");
  }

  async function updateQuantity(row: InventoryItem, availableQuantity: string) {
    // TODO(backend): PATCH /api/v1/organizations/{orgId}/inventory/{inventoryId} { availableQuantity } → the row.
    // 409 "This inventory row was changed by someone else; reload and try again" → shown inside the dialog with Reload.
    commit(await mockUpdateQuantity(store, row.id, availableQuantity));
    toast.success("Quantity updated");
  }

  async function setThreshold(row: InventoryItem, lowStockThreshold: string | null) {
    // TODO(backend): PATCH /api/v1/organizations/{orgId}/inventory/{inventoryId} { lowStockThreshold: string | null } → the row.
    commit(await mockSetThreshold(store, row.id, lowStockThreshold));
    toast.success(lowStockThreshold === null ? "Alert level cleared" : "Alert level saved");
  }

  // TODO(backend): refetch the inventory queries here.
  const reload = () => {};

  return { rows, isLoading, isError, retry, addStock, updateQuantity, setThreshold, reload };
}
