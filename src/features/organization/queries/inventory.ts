import { inventoryApi, lookupApi, queryKeys, type CreateInventoryBody, type InventoryItem, type UpdateInventoryBody } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** Every stock row of the organization. The overview and the category pages share this one cache entry. */
export function useInventory(orgId: string) {
  return useQuery({ queryKey: queryKeys.inventory.list(orgId), queryFn: () => inventoryApi.listInventory(orgId) });
}

/** Resource categories that can be stock: everything except FUNDS. */
export function useStockCategories() {
  return useQuery({
    queryKey: queryKeys.lookup.categories(),
    queryFn: lookupApi.listCategories,
    staleTime: Infinity,
    select: (data) => data.items.filter((category) => category.supportedType !== "FUNDS"),
  });
}

/** Public places stock can be held at, with coordinates for the map. */
export function useLocations() {
  return useQuery({ queryKey: queryKeys.lookup.locations(), queryFn: lookupApi.listLocations, staleTime: Infinity, select: (data) => data.items });
}

/** Adds a stock row. */
export function useCreateInventory(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateInventoryBody) => inventoryApi.createInventory(orgId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(orgId) }),
  });
}

/** Changes a row's quantity or alert level. Refreshes after a 409 too, so Reload shows the other person's change. */
export function useUpdateInventory(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ row, body }: { row: InventoryItem; body: UpdateInventoryBody }) => inventoryApi.updateInventory(orgId, row.id, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(orgId) }),
  });
}

/** An item's picture. Declared event stock shows it too, so events refresh as well. */
export function useItemImageChange(orgId: string) {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all(orgId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
    ]);
  return {
    upload: useMutation({ mutationFn: ({ row, file }: { row: InventoryItem; file: File }) => inventoryApi.uploadImage(orgId, row.id, file), onSuccess }),
    remove: useMutation({ mutationFn: (row: InventoryItem) => inventoryApi.removeImage(orgId, row.id), onSuccess }),
  };
}
