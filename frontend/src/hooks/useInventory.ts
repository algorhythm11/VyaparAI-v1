import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  type ProductPayload,
} from "../api/inventory";

import type { Product } from "../types/product";

export function useInventory() {
  const queryClient = useQueryClient();

  // ============================================================
  // GET PRODUCTS
  // ============================================================

  const productsQuery = useQuery<Product[]>({
    queryKey: ["inventory"],
    queryFn: getProducts,
  });

  // ============================================================
  // CREATE PRODUCT
  // ============================================================

  const createMutation = useMutation({
    mutationFn: (data: ProductPayload) => {
      const stock = Number(data.stock) || 0;

      const payload: ProductPayload = {
        name: String(
          data.name ?? ""
        ).trim(),

        sku:
          data.sku
            ? String(data.sku).trim()
            : undefined,

        category: String(
          data.category ?? ""
        ).trim(),

        price:
          Number(data.price) || 0,

        stock,

        // Keep quantity synchronized with stock.
        quantity: stock,
      };

      return addProduct(payload);
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["inventory"],
      });
    },
  });

  // ============================================================
  // UPDATE PRODUCT
  // ============================================================

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Product>;
    }) => {
      const stock = Number(
        data.stock ?? 0
      ) || 0;

      const payload: ProductPayload = {
        name: String(
          data.name ?? ""
        ).trim(),

        sku:
          data.sku
            ? String(data.sku).trim()
            : undefined,

        category: String(
          data.category ?? ""
        ).trim(),

        price:
          Number(data.price ?? 0) || 0,

        stock,

        // Product type does not contain quantity,
        // so keep quantity synchronized with stock.
        quantity: stock,
      };

      return updateProduct(
        id,
        payload
      );
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["inventory"],
      });
    },
  });

  // ============================================================
  // DELETE PRODUCT
  // ============================================================

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["inventory"],
      });
    },
  });

  // ============================================================
  // RETURN
  // ============================================================

  return {
    ...productsQuery,

    createProduct:
      createMutation.mutateAsync,

    updateProduct:
      updateMutation.mutateAsync,

    deleteProduct:
      deleteMutation.mutateAsync,

    isCreating:
      createMutation.isPending,

    isUpdating:
      updateMutation.isPending,

    isDeleting:
      deleteMutation.isPending,
  };
}