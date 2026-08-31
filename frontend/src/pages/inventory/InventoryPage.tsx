import { useMemo, useState } from "react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import InventoryHeader from "../../components/inventory/InventoryHeader";
import InventoryStats from "../../components/inventory/InventoryStats";
import InventoryTable from "../../components/inventory/InventoryTable";
import ProductForm from "../../components/inventory/ProductForm";
import DeleteProductModal from "../../components/inventory/DeleteProductModal";

import type { Product } from "../../types/product";

import { useInventory } from "../../hooks/useInventory";

import {
  addProduct,
  updateProduct,
  deleteProduct,
} from "../../api/inventory";


// ============================================================
// TYPES
// ============================================================

interface ProductFormData {
  name: string;
  sku?: string;
  category: string;
  price: number;
  stock: number;
}


// ============================================================
// PAGE
// ============================================================

export default function InventoryPage() {
  const {
    data: products = [],
    refetch,
  } = useInventory();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const [editingProduct, setEditingProduct] =
    useState<Product | null>(null);

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  const [saving, setSaving] = useState(false);


  // ============================================================
  // CATEGORIES
  // ============================================================

  const categories = useMemo<string[]>(() => {
    const unique = Array.from(
      new Set(
        products
          .map((product: Product) => product.category)
          .filter(Boolean)
      )
    );

    return ["All", ...unique];
  }, [products]);


  // ============================================================
  // FILTER PRODUCTS
  // ============================================================

  const filteredProducts = useMemo(() => {
    const searchTerm = search.toLowerCase().trim();

    return products.filter((product: Product) => {
      const name =
        String(product.name ?? "").toLowerCase();

      const sku =
        String(product.sku ?? "").toLowerCase();

      const productCategory =
        String(product.category ?? "").toLowerCase();

      const matchesSearch =
        !searchTerm ||
        name.includes(searchTerm) ||
        sku.includes(searchTerm) ||
        productCategory.includes(searchTerm);

      const matchesCategory =
        category === "All" ||
        product.category === category;

      return (
        matchesSearch &&
        matchesCategory
      );
    });
  }, [
    products,
    search,
    category,
  ]);


  // ============================================================
  // SAVE PRODUCT
  // ============================================================

  const handleSaveProduct = async (
    data: ProductFormData
  ) => {
    if (saving) {
      return;
    }

    try {
      setSaving(true);

      // --------------------------------------------------------
      // NORMALIZE DATA
      // --------------------------------------------------------

      const stock = Math.max(
        0,
        Number(data.stock) || 0
      );

      const price = Math.max(
        0,
        Number(data.price) || 0
      );

      const payload = {
        name: String(
          data.name ?? ""
        ).trim(),

        sku: String(
          data.sku ?? ""
        ).trim(),

        category: String(
          data.category ?? ""
        ).trim(),

        price,

        // IMPORTANT:
        // Backend supports quantity + stock.
        // Send both with exactly the same value.
        stock,

        quantity: stock,
      };

      console.log(
        "PRODUCT SAVE PAYLOAD:",
        JSON.stringify(
          payload,
          null,
          2
        )
      );


      // --------------------------------------------------------
      // VALIDATION
      // --------------------------------------------------------

      if (!payload.name) {
        alert("Product name is required.");
        return;
      }

      if (!payload.category) {
        alert("Product category is required.");
        return;
      }

      if (
        !Number.isFinite(payload.price) ||
        payload.price < 0
      ) {
        alert("Please enter a valid price.");
        return;
      }

      if (
        !Number.isFinite(payload.quantity) ||
        payload.quantity < 0
      ) {
        alert("Please enter a valid stock quantity.");
        return;
      }


      // --------------------------------------------------------
      // UPDATE EXISTING PRODUCT
      // --------------------------------------------------------

      if (editingProduct) {
        const productId = String(
          editingProduct.id ?? ""
        ).trim();

        if (!productId) {
          alert(
            "Product ID is missing. Please refresh the inventory and try again."
          );
          return;
        }

        console.log(
          "UPDATING PRODUCT:",
          productId
        );

        const updated = await updateProduct(
          productId,
          payload
        );

        console.log(
          "PRODUCT UPDATED:",
          updated
        );

        alert(
          "Product updated successfully."
        );
      }


      // --------------------------------------------------------
      // CREATE NEW PRODUCT
      // --------------------------------------------------------

      else {
        console.log(
          "CREATING PRODUCT:",
          payload
        );

        const created = await addProduct(
          payload
        );

        console.log(
          "PRODUCT CREATED:",
          created
        );

        alert(
          "Product added successfully."
        );
      }


      // --------------------------------------------------------
      // REFRESH INVENTORY
      // --------------------------------------------------------

      await refetch();

      setEditingProduct(null);
      setShowForm(false);

    } catch (error: any) {
      console.error(
        "PRODUCT SAVE ERROR:",
        error
      );

      console.error(
        "PRODUCT SAVE RESPONSE:",
        error?.response?.data
      );

      console.error(
        "PRODUCT SAVE STATUS:",
        error?.response?.status
      );


      // --------------------------------------------------------
      // SHOW REAL BACKEND ERROR
      // --------------------------------------------------------

      const detail =
        error?.response?.data?.detail;

      if (Array.isArray(detail)) {
        const message = detail
          .map(
            (item: any) =>
              `${Array.isArray(item?.loc)
                ? item.loc.join(" → ")
                : "Error"}: ${
                item?.msg ??
                "Invalid value"
              }`
          )
          .join("\n");

        alert(
          `Product could not be saved:\n\n${message}`
        );
      }

      else if (detail) {
        alert(
          `Product could not be saved:\n\n${detail}`
        );
      }

      else if (
        error?.response?.status === 401
      ) {
        alert(
          "Your login session has expired. Please login again."
        );
      }

      else if (
        error?.response?.status === 404
      ) {
        alert(
          "Product API endpoint was not found. Please check the backend."
        );
      }

      else {
        alert(
          "Product could not be saved. Check the backend terminal and browser console for the exact error."
        );
      }

    } finally {
      setSaving(false);
    }
  };


  // ============================================================
  // DELETE PRODUCT
  // ============================================================

  const handleDeleteProduct = async () => {
    if (!selectedProduct) {
      return;
    }

    try {
      const productId = String(
        selectedProduct.id ?? ""
      ).trim();

      if (!productId) {
        alert(
          "Product ID is missing."
        );
        return;
      }

      await deleteProduct(
        productId
      );

      await refetch();

      setSelectedProduct(null);
      setShowDelete(false);

      alert(
        "Product deleted successfully."
      );

    } catch (error: any) {
      console.error(
        "DELETE PRODUCT ERROR:",
        error
      );

      const detail =
        error?.response?.data?.detail;

      alert(
        detail
          ? `Could not delete product:\n\n${detail}`
          : "Could not delete product."
      );
    }
  };


  // ============================================================
  // RENDER
  // ============================================================

  return (
    <DashboardLayout>

      <div className="space-y-8">

        {/* ====================================================
            HEADER
        ==================================================== */}

        <InventoryHeader
          onAddProduct={() => {
            setEditingProduct(null);
            setShowForm(true);
          }}
          search={search}
          onSearchChange={setSearch}
          category={category}
          categories={categories}
          onCategoryChange={setCategory}
        />


        {/* ====================================================
            STATS
        ==================================================== */}

        <InventoryStats
          products={filteredProducts}
        />


        {/* ====================================================
            TABLE
        ==================================================== */}

        <InventoryTable
          products={filteredProducts}

          onEdit={(product) => {
            setEditingProduct(product);
            setShowForm(true);
          }}

          onDelete={(product) => {
            setSelectedProduct(product);
            setShowDelete(true);
          }}
        />


        {/* ====================================================
            PRODUCT FORM
        ==================================================== */}

        <ProductForm
          open={showForm}
          product={editingProduct}

          onClose={() => {
            if (!saving) {
              setEditingProduct(null);
              setShowForm(false);
            }
          }}

          onSubmit={handleSaveProduct}
        />


        {/* ====================================================
            DELETE MODAL
        ==================================================== */}

        <DeleteProductModal
          open={showDelete}
          productName={
            selectedProduct?.name ?? ""
          }

          onCancel={() => {
            setSelectedProduct(null);
            setShowDelete(false);
          }}

          onDelete={
            handleDeleteProduct
          }
        />


        {/* ====================================================
            SAVING OVERLAY
        ==================================================== */}

        {saving && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm">

            <div className="rounded-2xl bg-surface px-8 py-6 text-center shadow-2xl">

              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-border border-t-primary" />

              <p className="mt-4 font-semibold text-text">
                Saving product...
              </p>

              <p className="mt-1 text-sm text-text-secondary">
                Please wait.
              </p>

            </div>

          </div>
        )}

      </div>

    </DashboardLayout>
  );
}