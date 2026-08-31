import axios from "./axios";


// ============================================================
// TYPES
// ============================================================

export interface ProductPayload {
  name: string;
  sku?: string;
  category: string;
  price: number;
  stock: number;
  quantity: number;
}


// ============================================================
// GET PRODUCTS
// ============================================================

export async function getProducts() {
  const response = await axios.get(
    "/inventory"
  );

  return response.data;
}


// ============================================================
// ADD PRODUCT
// ============================================================

export async function addProduct(
  data: ProductPayload
) {
  const payload = {
    name: String(data.name ?? "").trim(),
    sku: String(data.sku ?? "").trim(),
    category: String(data.category ?? "").trim(),
    price: Number(data.price) || 0,

    // Keep both synchronized
    stock: Number(data.stock) || 0,
    quantity: Number(data.quantity) || 0,
  };

  console.log(
    "POST /inventory:",
    payload
  );

  const response = await axios.post(
    "/inventory",
    payload
  );

  return response.data;
}


// ============================================================
// UPDATE PRODUCT
// ============================================================

export async function updateProduct(
  productId: string,
  data: ProductPayload
) {
  if (!productId) {
    throw new Error(
      "Product ID is required."
    );
  }

  const payload = {
    name: String(data.name ?? "").trim(),
    sku: String(data.sku ?? "").trim(),
    category: String(data.category ?? "").trim(),
    price: Number(data.price) || 0,

    // Keep both synchronized
    stock: Number(data.stock) || 0,
    quantity: Number(data.quantity) || 0,
  };

  console.log(
    `PUT /inventory/${productId}:`,
    payload
  );

  const response = await axios.put(
    `/inventory/${productId}`,
    payload
  );

  return response.data;
}


// ============================================================
// DELETE PRODUCT
// ============================================================

export async function deleteProduct(
  productId: string
) {
  if (!productId) {
    throw new Error(
      "Product ID is required."
    );
  }

  const response = await axios.delete(
    `/inventory/${productId}`
  );

  return response.data;
}