import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  X,
  Plus,
  Trash2,
} from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { getProducts } from "../../api/inventory";
import { getCustomers } from "../../api/customers";

import type { Product } from "../../types/product";
import type { Customer } from "../../types/customer";

import type {
  InvoiceStatus,
  PaymentMethod,
} from "../../types/invoice";

interface FormItem {
  productId: string;
  product: string;
  quantity: string;
  price: string;
}

interface InvoiceFormProps {
  open: boolean;

  onClose: () => void;

  onSave: (data: {
    customer: string;
    customer_id: string;

    customer_phone: string;
    customer_email?: string;
    customer_address?: string;

    items: {
      product: string;
      product_id: string;
      quantity: number;
      price: number;
    }[];

    total: number;

    initial_payment_amount: number;
    paid_amount: number;

    remaining_amount: number;

    payment_due_date?: string;

    status: InvoiceStatus;

    payment_method: PaymentMethod;

    openRazorpay: boolean;
    razorpayAmount: number;
  }) => Promise<void> | void;
}

const emptyItem = (): FormItem => ({
  productId: "",
  product: "",
  quantity: "1",
  price: "",
});

const roundMoney = (
  value: number
) =>
  Number(
    Math.max(
      0,
      value
    ).toFixed(2)
  );

const getAvailableStock = (
  product: Product
) => {
  const item =
    product as Product & {
      stock?: number;
      quantity?: number;
    };

  const stock =
    Number(item.stock);

  const quantity =
    Number(item.quantity);

  if (
    Number.isFinite(stock) &&
    stock > 0
  ) {
    return stock;
  }

  if (
    Number.isFinite(quantity) &&
    quantity > 0
  ) {
    return quantity;
  }

  return 0;
};

export default function InvoiceForm({
  open,
  onClose,
  onSave,
}: InvoiceFormProps) {
  const {
    data: products = [],
    isLoading: loadingProducts,
    isError: productsError,
  } = useQuery<Product[]>({
    queryKey: ["inventory"],
    queryFn: getProducts,
    enabled: open,
  });

  const {
    data: customers = [],
    isLoading: loadingCustomers,
    isError: customersError,
  } = useQuery<Customer[]>({
    queryKey: ["customers"],
    queryFn: getCustomers,
    enabled: open,
  });

  // ==========================================================
  // CUSTOMER
  // ==========================================================

  const [customerId, setCustomerId] =
    useState("");

  const [customerName, setCustomerName] =
    useState("");

  const [customerPhone, setCustomerPhone] =
    useState("");

  const [customerEmail, setCustomerEmail] =
    useState("");

  const [customerAddress, setCustomerAddress] =
    useState("");

  // ==========================================================
  // PRODUCTS
  // ==========================================================

  const [items, setItems] =
    useState<FormItem[]>([
      emptyItem(),
    ]);

  // ==========================================================
  // PAYMENT
  // ==========================================================

  /*
   * THIS IS THE AMOUNT CUSTOMER WILL PAY NOW.
   */
  const [amountNow, setAmountNow] =
    useState("0");

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(
      "Cash"
    );

  const [
    paymentDueDate,
    setPaymentDueDate,
  ] = useState("");

  const [status, setStatus] =
    useState<InvoiceStatus>(
      "Pending"
    );

  const [saving, setSaving] =
    useState(false);

  // ==========================================================
  // RESET
  // ==========================================================

  useEffect(() => {
    if (!open) {
      return;
    }

    setCustomerId("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setCustomerAddress("");

    setItems([
      emptyItem(),
    ]);

    setAmountNow("0");

    setPaymentMethod(
      "Cash"
    );

    setPaymentDueDate("");

    setStatus(
      "Pending"
    );

    setSaving(false);
  }, [open]);

  // ==========================================================
  // TOTAL
  // ==========================================================

  const total = useMemo(() => {
    const value =
      items.reduce(
        (
          sum,
          item
        ) =>
          sum +
          (
            Number(
              item.quantity
            ) || 0
          ) *
            (
              Number(
                item.price
              ) || 0
            ),
        0
      );

    return roundMoney(
      value
    );
  }, [items]);

  // ==========================================================
  // PAYING NOW
  // ==========================================================

  const payingNow = useMemo(() => {
    const value =
      Number(
        amountNow
      ) || 0;

    return roundMoney(
      Math.min(
        Math.max(
          0,
          value
        ),
        total
      )
    );
  }, [
    amountNow,
    total,
  ]);

  // ==========================================================
  // REMAINING
  // ==========================================================

  const remaining = useMemo(() => {
    return roundMoney(
      Math.max(
        0,
        total -
          payingNow
      )
    );
  }, [
    total,
    payingNow,
  ]);

  // ==========================================================
  // STATUS
  // ==========================================================

  useEffect(() => {
    /*
     * Online payment is NOT received until Razorpay succeeds.
     */

    if (
      paymentMethod !==
      "Cash"
    ) {
      setStatus(
        "Pending"
      );
      return;
    }

    setStatus(
      remaining <= 0
        ? "Paid"
        : "Pending"
    );
  }, [
    paymentMethod,
    remaining,
  ]);

  // ==========================================================
  // CUSTOMER SELECT
  // ==========================================================

  const selectCustomer = (
    id: string
  ) => {
    setCustomerId(
      id
    );

    const customer =
      customers.find(
        (
          item
        ) =>
          String(
            item.id
          ) ===
          String(id)
      );

    if (!customer) {
      return;
    }

    setCustomerName(
      customer.name ??
        ""
    );

    setCustomerPhone(
      customer.phone ??
        ""
    );

    setCustomerEmail(
      customer.email ??
        ""
    );

    setCustomerAddress(
      customer.address ??
        ""
    );
  };

  // ==========================================================
  // ADD ITEM
  // ==========================================================

  const addItem = () => {
    setItems(
      (
        current
      ) => [
        ...current,
        emptyItem(),
      ]
    );
  };

  const removeItem = (
    index: number
  ) => {
    setItems(
      (
        current
      ) => {
        const updated =
          current.filter(
            (
              _,
              i
            ) =>
              i !== index
          );

        return updated.length
          ? updated
          : [
              emptyItem(),
            ];
      }
    );
  };

  // ==========================================================
  // PRODUCT
  // ==========================================================

  const selectProduct = (
    index: number,
    productId: string
  ) => {
    const selected =
      products.find(
        (
          product
        ) =>
          String(
            product.id
          ) ===
          String(
            productId
          )
      );

    setItems(
      (
        current
      ) =>
        current.map(
          (
            item,
            i
          ) =>
            i === index
              ? {
                  ...item,

                  productId,

                  product:
                    selected?.name ??
                    "",

                  price:
                    selected
                      ? String(
                          selected.price ??
                            0
                        )
                      : "",
                }
              : item
        )
    );
  };

  // ==========================================================
  // QUANTITY
  // ==========================================================

  const updateQuantity = (
    index: number,
    value: string
  ) => {
    if (
      value !== "" &&
      !/^\d+$/.test(
        value
      )
    ) {
      return;
    }

    setItems(
      (
        current
      ) =>
        current.map(
          (
            item,
            i
          ) =>
            i === index
              ? {
                  ...item,
                  quantity:
                    value,
                }
              : item
        )
    );
  };

  // ==========================================================
  // PRICE
  // ==========================================================

  const updatePrice = (
    index: number,
    value: string
  ) => {
    if (
      value !== "" &&
      !/^\d*(\.\d*)?$/.test(
        value
      )
    ) {
      return;
    }

    setItems(
      (
        current
      ) =>
        current.map(
          (
            item,
            i
          ) =>
            i === index
              ? {
                  ...item,
                  price:
                    value,
                }
              : item
        )
    );
  };

  // ==========================================================
  // PAY FULL AMOUNT BUTTON
  //
  // IMPORTANT:
  // This is NOT a permanent selection.
  //
  // It simply fills the amount field.
  //
  // Example:
  //
  // click -> 3000
  // type  -> 1000
  //
  // remaining automatically becomes 2000.
  // ==========================================================

  const fillFullAmount = () => {
    if (
      total <= 0
    ) {
      return;
    }

    setAmountNow(
      String(total)
    );
  };

  // ==========================================================
  // PAYMENT METHOD
  // ==========================================================

  const changePaymentMethod = (
    method: PaymentMethod
  ) => {
    setPaymentMethod(
      method
    );

    if (
      method ===
      "Cash"
    ) {
      setStatus(
        remaining <= 0
          ? "Paid"
          : "Pending"
      );
    } else {
      setStatus(
        "Pending"
      );
    }
  };

  // ==========================================================
  // SAVE
  // ==========================================================

  const handleSave =
    async () => {
      // ------------------------------------------------------
      // CUSTOMER
      // ------------------------------------------------------

      if (
        !customerId.trim()
      ) {
        alert(
          "Please select a customer."
        );
        return;
      }

      if (
        !customerPhone.trim()
      ) {
        alert(
          "Customer phone number is required."
        );
        return;
      }

      if (
        !/^\d{10}$/.test(
          customerPhone.trim()
        )
      ) {
        alert(
          "Please enter a valid 10 digit phone number."
        );
        return;
      }

      // ------------------------------------------------------
      // ITEMS
      // ------------------------------------------------------

      const validItems =
        items.filter(
          (
            item
          ) =>
            item.productId.trim() !==
            ""
        );

      if (
        validItems.length ===
        0
      ) {
        alert(
          "Please select at least one product."
        );
        return;
      }

      for (
        const item of validItems
      ) {
        const product =
          products.find(
            (
              p
            ) =>
              String(
                p.id
              ) ===
              String(
                item.productId
              )
          );

        if (!product) {
          alert(
            "Selected product was not found."
          );
          return;
        }

        const quantity =
          Number(
            item.quantity
          );

        const price =
          Number(
            item.price
          );

        if (
          !Number.isInteger(
            quantity
          ) ||
          quantity <= 0
        ) {
          alert(
            `Invalid quantity for ${product.name}.`
          );
          return;
        }

        const stock =
          getAvailableStock(
            product
          );

        if (
          quantity >
          stock
        ) {
          alert(
            `${product.name} has only ${stock} unit(s) available. Requested: ${quantity}.`
          );
          return;
        }

        if (
          !Number.isFinite(
            price
          ) ||
          price < 0
        ) {
          alert(
            `Invalid price for ${product.name}.`
          );
          return;
        }
      }

      // ------------------------------------------------------
      // TOTAL
      // ------------------------------------------------------

      if (
        total <= 0
      ) {
        alert(
          "Invoice total must be greater than ₹0."
        );
        return;
      }

      // ------------------------------------------------------
      // PAYMENT NOW
      // ------------------------------------------------------

      if (
        payingNow <= 0
      ) {
        alert(
          "Enter the amount the customer wants to pay now."
        );
        return;
      }

      if (
        payingNow >
        total
      ) {
        alert(
          "Pay Now amount cannot be greater than the invoice total."
        );
        return;
      }

      // ------------------------------------------------------
      // DUE DATE
      // ------------------------------------------------------

      if (
        remaining > 0 &&
        !paymentDueDate
      ) {
        alert(
          "Please select the date when the customer will pay the remaining amount."
        );
        return;
      }

      // ------------------------------------------------------
      // ONLINE
      // ------------------------------------------------------

      const isOnline =
        paymentMethod !==
        "Cash";

      /*
       * CASH:
       * customer has already given this money.
       *
       * ONLINE:
       * customer has NOT given this money yet.
       * Razorpay will collect it after invoice creation.
       */

      const paidAmount =
        isOnline
          ? 0
          : payingNow;

      const finalStatus:
        InvoiceStatus =
        isOnline
          ? "Pending"
          : remaining <=
              0
          ? "Paid"
          : "Pending";

      const invoiceData = {
        customer:
          customerName.trim(),

        customer_id:
          customerId.trim(),

        customer_phone:
          customerPhone.trim(),

        customer_email:
          customerEmail.trim() ||
          undefined,

        customer_address:
          customerAddress.trim() ||
          undefined,

        items:
          validItems.map(
            (
              item
            ) => ({
              product:
                item.product,

              product_id:
                String(
                  item.productId
                ),

              quantity:
                Number(
                  item.quantity
                ),

              price:
                Number(
                  item.price
                ),
            })
          ),

        total:
          roundMoney(
            total
          ),

        initial_payment_amount:
          roundMoney(
            payingNow
          ),

        paid_amount:
          roundMoney(
            paidAmount
          ),

        remaining_amount:
          roundMoney(
            isOnline
              ? total
              : remaining
          ),

        outstanding:
          roundMoney(
            isOnline
              ? total
              : remaining
          ),

        payment_due_date:
          remaining > 0
            ? paymentDueDate
            : undefined,

        status:
          finalStatus,

        payment_method:
          paymentMethod,

        openRazorpay:
          isOnline,

        razorpayAmount:
          isOnline
            ? roundMoney(
                payingNow
              )
            : 0,
      };

      console.log(
        "FINAL INVOICE DATA:",
        invoiceData
      );

      try {
        setSaving(true);

        await onSave(
          invoiceData
        );
      } catch (
        error
      ) {
        console.error(
          "Invoice save error:",
          error
        );
        throw error;
      } finally {
        setSaving(false);
      }
    };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

      <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-surface p-6 text-text shadow-2xl">

        {/* HEADER */}

        <div className="mb-7 flex items-start justify-between">

          <div>
            <h2 className="text-2xl font-bold">
              Create New Invoice
            </h2>

            <p className="mt-1 text-sm text-text-secondary">
              Create the bill and collect the customer's first payment.
            </p>
          </div>

          <button
            type="button"
            onClick={
              onClose
            }
            disabled={
              saving
            }
            className="rounded-lg p-2 text-text-secondary hover:bg-surface-2 disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>

        </div>

        {/* CUSTOMER */}

        <section className="mb-7 rounded-2xl border border-border bg-surface-2 p-5">

          <h3 className="text-lg font-semibold">
            Customer Details
          </h3>

          <p className="mb-5 mt-1 text-sm text-text-secondary">
            Select an existing customer.
          </p>

          <div className="mb-5">

            <label className="mb-2 block text-sm font-medium">
              Select Customer *
            </label>

            <select
              value={
                customerId
              }
              disabled={
                loadingCustomers ||
                customers.length ===
                  0 ||
                saving
              }
              onChange={(e) =>
                selectCustomer(
                  e.target.value
                )
              }
              className="w-full rounded-xl border border-border bg-surface px-4 py-3"
            >

              <option value="">
                {loadingCustomers
                  ? "Loading customers..."
                  : customers.length ===
                    0
                  ? "No customers available"
                  : "Select customer"}
              </option>

              {customers.map(
                (
                  customer
                ) => (
                  <option
                    key={String(
                      customer.id
                    )}
                    value={String(
                      customer.id
                    )}
                  >
                    {customer.name}{" "}
                    —{" "}
                    {customer.phone}
                  </option>
                )
              )}

            </select>

          </div>

          {customersError && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              Unable to load customers.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">

            <input
              value={
                customerName
              }
              readOnly
              placeholder="Customer name"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3"
            />

            <input
              value={
                customerPhone
              }
              readOnly
              placeholder="Phone"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3"
            />

            <input
              value={
                customerEmail
              }
              readOnly
              placeholder="Email"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3"
            />

            <input
              value={
                customerAddress
              }
              readOnly
              placeholder="Address"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3"
            />

          </div>

        </section>

        {/* PRODUCTS */}

        <section className="mb-7">

          <div className="mb-4 flex items-center justify-between">

            <div>
              <h3 className="text-lg font-semibold">
                Products
              </h3>

              <p className="text-sm text-text-secondary">
                Select products for this invoice.
              </p>
            </div>

            <span className="text-sm text-text-secondary">
              {loadingProducts
                ? "Loading..."
                : `${products.length} products available`}
            </span>

          </div>

          {productsError && (
            <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
              Unable to load inventory.
            </p>
          )}

          <div className="space-y-4">

            {items.map(
              (
                item,
                index
              ) => {

                const product =
                  products.find(
                    (
                      p
                    ) =>
                      String(
                        p.id
                      ) ===
                      String(
                        item.productId
                      )
                  );

                const quantity =
                  Number(
                    item.quantity
                  ) || 0;

                const price =
                  Number(
                    item.price
                  ) || 0;

                const amount =
                  quantity *
                  price;

                return (
                  <div
                    key={index}
                    className="rounded-2xl border border-border bg-surface-2 p-5"
                  >

                    <div className="mb-4 flex items-center justify-between">

                      <p className="font-semibold">
                        Product{" "}
                        {index + 1}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          removeItem(
                            index
                          )
                        }
                        disabled={
                          saving
                        }
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                      >

                        <Trash2 className="h-4 w-4" />

                        Remove

                      </button>

                    </div>

                    <div className="grid gap-4 md:grid-cols-12">

                      <div className="md:col-span-5">

                        <label className="mb-2 block text-sm font-medium">
                          Product *
                        </label>

                        <select
                          value={
                            item.productId
                          }
                          disabled={
                            loadingProducts ||
                            saving
                          }
                          onChange={(e) =>
                            selectProduct(
                              index,
                              e.target.value
                            )
                          }
                          className="w-full rounded-xl border border-border bg-surface px-4 py-3"
                        >

                          <option value="">
                            Select product
                          </option>

                          {products.map(
                            (
                              p
                            ) => {

                              const stock =
                                getAvailableStock(
                                  p
                                );

                              return (
                                <option
                                  key={String(
                                    p.id
                                  )}
                                  value={String(
                                    p.id
                                  )}
                                  disabled={
                                    stock <=
                                    0
                                  }
                                >
                                  {
                                    p.name
                                  }{" "}
                                  — ₹
                                  {Number(
                                    p.price ??
                                      0
                                  ).toLocaleString(
                                    "en-IN"
                                  )}{" "}
                                  | Stock:{" "}
                                  {stock}
                                </option>
                              );
                            }
                          )}

                        </select>

                      </div>

                      <div className="md:col-span-2">

                        <label className="mb-2 block text-sm font-medium">
                          Quantity *
                        </label>

                        <input
                          type="number"
                          min="1"
                          value={
                            item.quantity
                          }
                          onChange={(e) =>
                            updateQuantity(
                              index,
                              e.target.value
                            )
                          }
                          disabled={
                            saving
                          }
                          className="w-full rounded-xl border border-border bg-surface px-4 py-3"
                        />

                        {product && (
                          <p className="mt-1 text-xs text-text-secondary">
                            Available:{" "}
                            {
                              getAvailableStock(
                                product
                              )
                            }
                          </p>
                        )}

                      </div>

                      <div className="md:col-span-2">

                        <label className="mb-2 block text-sm font-medium">
                          Unit Price *
                        </label>

                        <div className="relative">

                          <span className="absolute left-3 top-1/2 -translate-y-1/2">
                            ₹
                          </span>

                          <input
                            type="text"
                            inputMode="decimal"
                            value={
                              item.price
                            }
                            onChange={(e) =>
                              updatePrice(
                                index,
                                e.target.value
                              )
                            }
                            disabled={
                              saving
                            }
                            className="w-full rounded-xl border border-border bg-surface py-3 pl-8 pr-3"
                          />

                        </div>

                      </div>

                      <div className="md:col-span-3">

                        <label className="mb-2 block text-sm font-medium">
                          Amount
                        </label>

                        <div className="flex h-[50px] items-center justify-end rounded-xl border border-border bg-surface px-4 text-lg font-bold">
                          ₹
                          {amount.toLocaleString(
                            "en-IN"
                          )}
                        </div>

                      </div>

                    </div>

                  </div>
                );
              }
            )}

          </div>

          <button
            type="button"
            onClick={
              addItem
            }
            disabled={
              saving
            }
            className="mt-4 flex items-center gap-2 rounded-xl border border-primary px-4 py-2.5 font-semibold text-primary hover:bg-primary/10"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>

        </section>

        {/* PAYMENT */}

        <section className="mb-7 rounded-2xl border border-border bg-surface-2 p-5">

          <h3 className="mb-5 text-lg font-semibold">
            Payment Summary
          </h3>

          {/* TOTAL */}

          <div className="flex items-center justify-between">

            <span className="text-text-secondary">
              Invoice Total
            </span>

            <span className="text-2xl font-bold">
              ₹
              {total.toLocaleString(
                "en-IN"
              )}
            </span>

          </div>

          {/* PAY NOW */}

          <div className="mt-5">

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

              <div>

                <p className="font-semibold">
                  Amount to Pay Now
                </p>

                <p className="text-xs text-text-secondary">
                  Enter how much the customer is paying today.
                </p>

              </div>

              <div className="w-full sm:w-56">

                <div className="relative">

                  <span className="absolute left-3 top-1/2 -translate-y-1/2">
                    ₹
                  </span>

                  <input
                    type="number"
                    min="0"
                    max={
                      total
                    }
                    step="0.01"
                    value={
                      amountNow
                    }
                    onChange={(e) =>
                      setAmountNow(
                        e.target.value
                      )
                    }
                    disabled={
                      saving
                    }
                    className="w-full rounded-xl border border-border bg-surface py-3 pl-8 pr-3 text-right font-semibold"
                  />

                </div>

              </div>

            </div>

            {/* FULL BUTTON */}

            <div className="mt-3 flex justify-end">

              <button
                type="button"
                onClick={
                  fillFullAmount
                }
                disabled={
                  total <= 0 ||
                  saving
                }
                className="rounded-xl border border-primary px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
              >
                Pay Full Amount Now
              </button>

            </div>

          </div>

          {/* REMAINING */}

          <div className="mt-5 border-t border-border pt-5">

            <div className="flex items-center justify-between">

              <span className="font-semibold">
                Remaining After Payment
              </span>

              <span
                className={
                  remaining > 0
                    ? "text-2xl font-bold text-orange-600"
                    : "text-2xl font-bold text-green-600"
                }
              >
                ₹
                {remaining.toLocaleString(
                  "en-IN"
                )}
              </span>

            </div>

          </div>

          {/* DUE DATE */}

          {remaining > 0 && (

            <div className="mt-5">

              <label className="mb-2 block text-sm font-semibold">
                Customer Promised Payment Date *
              </label>

              <input
                type="date"
                value={
                  paymentDueDate
                }
                min={
                  new Date()
                    .toISOString()
                    .split("T")[0]
                }
                onChange={(e) =>
                  setPaymentDueDate(
                    e.target.value
                  )
                }
                disabled={
                  saving
                }
                className="w-full rounded-xl border border-border bg-surface px-4 py-3"
              />

            </div>

          )}

        </section>

        {/* PAYMENT METHOD */}

        <section className="mb-7 rounded-2xl border border-border p-5">

          <h3 className="mb-5 text-lg font-semibold">
            Payment Method
          </h3>

          <select
            value={
              paymentMethod
            }
            onChange={(e) =>
              changePaymentMethod(
                e.target.value as PaymentMethod
              )
            }
            disabled={
              saving
            }
            className="w-full rounded-xl border border-border bg-surface px-4 py-3"
          >

            <option value="Cash">
              Cash
            </option>

            <option value="UPI">
              UPI
            </option>

            <option value="Card">
              Card
            </option>

            <option value="Bank Transfer">
              Bank Transfer
            </option>

            <option value="Razorpay">
              Razorpay
            </option>

          </select>

          {paymentMethod !==
            "Cash" && (

            <div className="mt-4 rounded-xl border border-blue-300 bg-blue-50 p-4">

              <p className="font-semibold text-blue-800">
                Razorpay payment
              </p>

              <p className="mt-1 text-sm text-blue-700">
                After clicking Create Invoice, Razorpay will open automatically for:
                {" ₹"}
                {payingNow.toLocaleString(
                  "en-IN"
                )}
              </p>

              <p className="mt-2 text-xs text-blue-700">
                The invoice remains Pending until the payment is successfully verified.
              </p>

            </div>

          )}

        </section>

        {/* FINAL SUMMARY */}

        <div className="mb-6 rounded-2xl bg-[#2B6F79] p-5 text-white">

          <div className="grid gap-5 md:grid-cols-3">

            <div>
              <p className="text-sm opacity-80">
                Invoice Total
              </p>

              <p className="mt-1 text-3xl font-bold">
                ₹
                {total.toLocaleString(
                  "en-IN"
                )}
              </p>
            </div>

            <div>
              <p className="text-sm opacity-80">
                Pay Now
              </p>

              <p className="mt-1 text-2xl font-bold">
                ₹
                {payingNow.toLocaleString(
                  "en-IN"
                )}
              </p>
            </div>

            <div>
              <p className="text-sm opacity-80">
                Remaining
              </p>

              <p className="mt-1 text-2xl font-bold">
                ₹
                {remaining.toLocaleString(
                  "en-IN"
                )}
              </p>
            </div>

          </div>

        </div>

        {/* BUTTONS */}

        <div className="flex justify-end gap-3">

          <button
            type="button"
            onClick={
              onClose
            }
            disabled={
              saving
            }
            className="rounded-xl border border-border px-5 py-3 font-semibold"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={
              handleSave
            }
            disabled={
              saving ||
              loadingProducts ||
              loadingCustomers ||
              products.length ===
                0 ||
              customers.length ===
                0
            }
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving
              ? "Creating..."
              : paymentMethod !==
                "Cash"
              ? `Create Invoice & Pay ₹${payingNow.toLocaleString(
                  "en-IN"
                )}`
              : remaining ===
                0
              ? "Create Paid Invoice"
              : "Create Invoice"}
          </button>

        </div>

      </div>
    </div>
  );
}