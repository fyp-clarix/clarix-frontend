"use client";

import type { InventoryItem } from "@/lib/api";
import { toast } from "sonner";
import type { StockOutput } from "../../../form-schemas";
import {
  useAddSite,
  useCreateInventory,
  useSites,
  useStockCategories,
} from "../../../queries/inventory";
import { AddStockDialog } from "./add-stock-dialog";

const NO_CATEGORIES: never[] = [];

type NewStockDialogProps = {
  orgId: string;
  open: boolean;
  onClose: () => void;
  /** The new inventory row, once it exists. */
  onAdded?: (row: InventoryItem) => void;
};

/**
 * The inventory's Add stock window, carrying its own data, for places outside the inventory pages: declaring a kind of
 * stock to an event that the organization hasn't recorded yet.
 */
export function NewStockDialog({
  orgId,
  open,
  onClose,
  onAdded,
}: NewStockDialogProps) {
  const categories = useStockCategories();
  const sites = useSites(orgId);
  const addSite = useAddSite(orgId);
  const create = useCreateInventory(orgId);

  // The dialog shows 400 field messages and the duplicate-row 409 itself.
  async function addStock(values: StockOutput, picture: File | null) {
    const { row, pictureSaved } = await create.mutateAsync({
      body: values,
      picture,
    });
    if (pictureSaved) toast.success("Added to your inventory");
    else
      toast.warning(
        "Added to your inventory, but its picture didn't upload. Add it again from Inventory.",
      );
    onAdded?.(row);
  }

  // Opened from inside another form: keep its submit from reaching that form (React passes it up through the portal).
  return (
    <div className="contents" onSubmit={(e) => e.stopPropagation()}>
      <AddStockDialog
        open={open}
        categories={categories.data ?? NO_CATEGORIES}
        locations={sites.data ?? []}
        onAddSite={addSite.mutateAsync}
        onClose={onClose}
        onSubmit={addStock}
      />
    </div>
  );
}
