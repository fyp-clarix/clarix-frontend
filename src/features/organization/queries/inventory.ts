import {
  inventoryApi,
  lookupApi,
  queryKeys,
  type AddSiteBody,
  type CreateInventoryBody,
  type InventoryItem,
  type UpdateInventoryBody,
} from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** Every stock row of the organization. The overview and the category pages share this one cache entry. */
export function useInventory(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.list(orgId),
    queryFn: () => inventoryApi.listInventory(orgId),
  });
}

/** Resource categories that can be stock: everything except FUNDS. */
export function useStockCategories() {
  return useQuery({
    queryKey: queryKeys.lookup.categories(),
    queryFn: lookupApi.listCategories,
    staleTime: Infinity,
    select: (data) =>
      data.items.filter((category) => category.supportedType !== "FUNDS"),
  });
}

/** The shared public places, with coordinates for the map. */
export function useLocations() {
  return useQuery({
    queryKey: queryKeys.lookup.locations(),
    queryFn: lookupApi.listLocations,
    staleTime: Infinity,
    select: (data) => data.items,
  });
}

/** The organization's own sites (2026-12-14); empty until it declares or adds one. */
export function useSites(orgId: string) {
  return useQuery({
    queryKey: queryKeys.inventory.sites(orgId),
    queryFn: () => inventoryApi.listSites(orgId),
    select: (data) => data.items,
  });
}

/** Adds a site, then refetches the site list. */
export function useAddSite(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AddSiteBody) => inventoryApi.addSite(orgId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.sites(orgId),
      }),
  });
}

/**
 * Adds a stock row, then uploads its picture if one was chosen. The row is kept when only the picture fails:
 * pictureSaved says so, and the picture can be added again from the item.
 */
export function useCreateInventory(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      body,
      picture,
    }: {
      body: CreateInventoryBody;
      picture: File | null;
    }) => {
      const row = await inventoryApi.createInventory(orgId, body);
      if (!picture) return { row, pictureSaved: true };
      try {
        await inventoryApi.uploadImage(orgId, row.id, picture);
        return { row, pictureSaved: true };
      } catch {
        return { row, pictureSaved: false };
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.all(orgId),
      }),
  });
}

/** Changes a row's quantity or alert level. Refreshes after a 409 too, so Reload shows the other person's change. */
export function useUpdateInventory(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      row,
      body,
    }: {
      row: InventoryItem;
      body: UpdateInventoryBody;
    }) => inventoryApi.updateInventory(orgId, row.id, body),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.all(orgId),
      }),
  });
}

/** An item's picture. Declared event stock shows it too, so events refresh as well. */
export function useItemImageChange(orgId: string) {
  const queryClient = useQueryClient();
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.all(orgId),
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.event.all }),
    ]);
  return {
    upload: useMutation({
      mutationFn: ({ row, file }: { row: InventoryItem; file: File }) =>
        inventoryApi.uploadImage(orgId, row.id, file),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (row: InventoryItem) =>
        inventoryApi.removeImage(orgId, row.id),
      onSuccess,
    }),
  };
}
