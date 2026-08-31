import { useState } from "react";

import {
  Eye,
  X,
  CheckCircle2,
  Clock3,
  Ban,
  CreditCard,
} from "lucide-react";

import type { Invoice } from "../../types/invoice";

import {
  updateInvoiceStatus,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from "../../api/billing";

interface InvoiceTableProps {
  invoices: Invoice[];
  onRefresh?: () => void;
}

type InvoiceStatus =
  | "Pending"
  | "Paid"
  | "Cancelled";

// ============================================================
// HELPERS
// ============================================================

const getInvoiceId = (
  invoice: Invoice
): string => {
  return String(
    invoice.id ??
      invoice._id ??
      ""
  );
};

const getTotal = (
  invoice: Invoice
): number => {
  return Math.max(
    0,
    Number(
      invoice.total ?? 0
    )
  );
};

const getPaidAmount = (
  invoice: Invoice
): number => {
  const total =
    getTotal(invoice);

  const paid = Math.max(
    0,
    Number(
      invoice.paid_amount ??
        0
    )
  );

  return Math.min(
    paid,
    total
  );
};

const getRemainingAmount = (
  invoice: Invoice
): number => {
  const total =
    getTotal(invoice);

  const paid =
    getPaidAmount(
      invoice
    );

  return Math.max(
    0,
    Number(
      (
        total -
        paid
      ).toFixed(2)
    )
  );
};

const money = (
  value: unknown
): string => {
  return `₹${Number(
    value ?? 0
  ).toLocaleString(
    "en-IN",
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }
  )}`;
};

const formatDate = (
  value?: string
): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(
    value
  );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "—";
  }

  return date.toLocaleDateString(
    "en-IN"
  );
};

const formatDueDate = (
  value?: string
): string => {
  if (!value) {
    return "—";
  }

  const date =
    new Date(
      `${value}T00:00:00`
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return date.toLocaleDateString(
    "en-IN"
  );
};

// ============================================================
// RAZORPAY TYPE
// ============================================================

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

// ============================================================
// COMPONENT
// ============================================================

export default function InvoiceTable({
  invoices,
  onRefresh,
}: InvoiceTableProps) {
  const [
    selectedInvoice,
    setSelectedInvoice,
  ] = useState<Invoice | null>(
    null
  );

  const [
    updating,
    setUpdating,
  ] = useState(false);

  const [
    paying,
    setPaying,
  ] = useState(false);

  // ==========================================================
  // LOAD RAZORPAY
  // ==========================================================

  const loadRazorpay =
    async () => {
      if (
        window.Razorpay
      ) {
        return window.Razorpay;
      }

      await new Promise<void>(
        (
          resolve,
          reject
        ) => {
          const existing =
            document.querySelector<HTMLScriptElement>(
              'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
            );

          if (existing) {
            existing.addEventListener(
              "load",
              () => resolve(),
              {
                once: true,
              }
            );

            existing.addEventListener(
              "error",
              () =>
                reject(
                  new Error(
                    "Unable to load Razorpay Checkout."
                  )
                ),
              {
                once: true,
              }
            );

            return;
          }

          const script =
            document.createElement(
              "script"
            );

          script.src =
            "https://checkout.razorpay.com/v1/checkout.js";

          script.async = true;

          script.onload =
            () => resolve();

          script.onerror =
            () =>
              reject(
                new Error(
                  "Unable to load Razorpay Checkout."
                )
              );

          document.body.appendChild(
            script
          );
        }
      );

      if (
        !window.Razorpay
      ) {
        throw new Error(
          "Razorpay Checkout is unavailable."
        );
      }

      return window.Razorpay;
    };

  // ==========================================================
  // ONLINE PAYMENT
  //
  // ALWAYS PAY ONLY THE REMAINING AMOUNT.
  //
  // Example:
  //
  // Total = 3000
  // Paid  = 1000
  // Due   = 2000
  //
  // Razorpay = 2000
  // ==========================================================

  const handleOnlinePayment =
    async () => {
      if (
        !selectedInvoice
      ) {
        return;
      }

      const invoiceId =
        getInvoiceId(
          selectedInvoice
        );

      if (!invoiceId) {
        alert(
          "Invoice ID not found."
        );
        return;
      }

      const total =
        getTotal(
          selectedInvoice
        );

      const paid =
        getPaidAmount(
          selectedInvoice
        );

      const remaining =
        getRemainingAmount(
          selectedInvoice
        );

      console.log(
        "START ONLINE PAYMENT:",
        {
          invoiceId,
          total,
          paid,
          remaining,
        }
      );

      if (
        remaining <=
        0
      ) {
        alert(
          "This invoice is already fully paid."
        );
        return;
      }

      try {
        setPaying(true);

        // ------------------------------------------------------
        // CREATE BACKEND ORDER
        //
        // Backend calculates the exact current remaining amount.
        // ------------------------------------------------------

        const order =
          await createRazorpayOrder(
            invoiceId
          );

        const razorpayRupees =
          Number(
            order.amount
          ) / 100;

        const backendCollection =
          Number(
            order.remaining_amount ??
              razorpayRupees
          );

        // ------------------------------------------------------
        // SAFETY CHECK
        // ------------------------------------------------------

        if (
          Math.abs(
            backendCollection -
              remaining
          ) > 0.01
        ) {
          throw new Error(
            `Payment amount mismatch. Invoice remaining is ${money(
              remaining
            )}, but Razorpay order is ${money(
              backendCollection
            )}.`
          );
        }

        if (
          Number(
            order.amount
          ) <= 0
        ) {
          throw new Error(
            "Razorpay amount must be greater than zero."
          );
        }

        // ------------------------------------------------------
        // LOAD CHECKOUT
        // ------------------------------------------------------

        const Razorpay =
          await loadRazorpay();

        // ------------------------------------------------------
        // CHECKOUT
        // ------------------------------------------------------

        const checkout =
          new Razorpay({
            key:
              order.key_id,

            // Razorpay requires paise.
            amount:
              Number(
                order.amount
              ),

            currency:
              order.currency ||
              "INR",

            name:
              "VyaparAI",

            description:
              `Remaining payment for invoice ${invoiceId}`,

            order_id:
              order.order_id,

            prefill: {
              name:
                selectedInvoice.customer ??
                order.customer ??
                "",

              email:
                selectedInvoice.customer_email ??
                "",

              contact:
                selectedInvoice.customer_phone ??
                "",
            },

            notes: {
              invoice_id:
                invoiceId,

              payment_type:
                "remaining",
            },

            theme: {
              color:
                "#2B6F79",
            },

            handler:
              async (
                response: RazorpayResponse
              ) => {
                try {
                  console.log(
                    "RAZORPAY RESPONSE:",
                    response
                  );

                  // ------------------------------------------------
                  // VERIFY PAYMENT
                  // ------------------------------------------------

                  const result =
                    await verifyRazorpayPayment(
                      invoiceId,
                      response
                    );

                  /*
                   * Current backend response:
                   *
                   * {
                   *   success: true,
                   *   message: "...",
                   *   amount_paid: 2000,
                   *   invoice: {...}
                   * }
                   */

                  const updatedInvoice =
                    result.invoice;

                  if (
                    !updatedInvoice
                  ) {
                    throw new Error(
                      "Payment was verified, but updated invoice was not returned."
                    );
                  }

                  setSelectedInvoice(
                    updatedInvoice
                  );

                  // ------------------------------------------------
                  // REFRESH BILLING PAGE
                  // ------------------------------------------------

                  await Promise.resolve(
                    onRefresh?.()
                  );

                  // ------------------------------------------------
                  // FINAL BALANCE
                  // ------------------------------------------------

                  const finalRemaining =
                    getRemainingAmount(
                      updatedInvoice
                    );

                  const finalPaid =
                    getPaidAmount(
                      updatedInvoice
                    );

                  const finalTotal =
                    getTotal(
                      updatedInvoice
                    );

                  console.log(
                    "PAYMENT COMPLETE:",
                    {
                      total:
                        finalTotal,

                      paid:
                        finalPaid,

                      remaining:
                        finalRemaining,

                      status:
                        updatedInvoice.status,
                    }
                  );

                  if (
                    finalRemaining <=
                      0
                  ) {
                    alert(
                      "Payment successful. Invoice is fully paid."
                    );
                  } else {
                    alert(
                      `Payment successful. ${money(
                        finalRemaining
                      )} is still pending.`
                    );
                  }
                } catch (
                  error: any
                ) {
                  console.error(
                    "PAYMENT VERIFICATION ERROR:",
                    error
                  );

                  console.error(
                    "VERIFICATION RESPONSE:",
                    error?.response
                      ?.data
                  );

                  const detail =
                    error?.response
                      ?.data
                      ?.detail;

                  alert(
                    typeof detail ===
                      "string"
                      ? `Payment verification failed:\n\n${detail}`
                      : "Payment was received, but verification failed. Please check the payment status before retrying."
                  );

                  /*
                   * Important:
                   * Refresh because the backend may already have
                   * processed the payment.
                   */

                  try {
                    await Promise.resolve(
                      onRefresh?.()
                    );
                  } catch {
                    // Ignore refresh failure.
                  }
                } finally {
                  setPaying(false);
                }
              },

            modal: {
              ondismiss:
                () => {
                  setPaying(
                    false
                  );
                },
            },
          });

        checkout.open();
      } catch (
        error
      ) {
        console.error(
          "ONLINE PAYMENT ERROR:",
          error
        );

        alert(
          error instanceof
            Error
            ? error.message
            : "Unable to start online payment."
        );

        setPaying(false);
      }
    };

  // ==========================================================
  // STATUS
  // ==========================================================

  const handleStatusChange =
    async (
      status: InvoiceStatus
    ) => {
      if (
        !selectedInvoice
      ) {
        return;
      }

      const invoiceId =
        getInvoiceId(
          selectedInvoice
        );

      if (!invoiceId) {
        alert(
          "Invoice ID not found."
        );
        return;
      }

      try {
        setUpdating(
          true
        );

        const updated =
          await updateInvoiceStatus(
            invoiceId,
            status
          );

        setSelectedInvoice(
          updated
        );

        await Promise.resolve(
          onRefresh?.()
        );
      } catch (
        error
      ) {
        console.error(
          "STATUS UPDATE ERROR:",
          error
        );

        alert(
          error instanceof
            Error
            ? error.message
            : "Unable to update invoice status."
        );
      } finally {
        setUpdating(
          false
        );
      }
    };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <>
      {/* ======================================================
          TABLE
      ====================================================== */}

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">

        <div className="overflow-x-auto">

          <table className="w-full min-w-[900px]">

            <thead className="border-b border-border bg-surface-2">

              <tr className="text-left">

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Invoice ID
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Customer
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Total
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-green-600">
                  Paid
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-orange-600">
                  Remaining
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Status
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Date
                </th>

                <th className="px-6 py-4 text-sm font-semibold text-text">
                  Action
                </th>

              </tr>

            </thead>

            <tbody>

              {invoices.length ===
              0 ? (

                <tr>

                  <td
                    colSpan={8}
                    className="px-6 py-12 text-center text-text-secondary"
                  >
                    No invoices found.
                  </td>

                </tr>

              ) : (

                invoices.map(
                  (
                    invoice
                  ) => {

                    const status =
                      invoice.status ??
                      "Pending";

                    return (
                      <tr
                        key={getInvoiceId(
                          invoice
                        )}
                        className="border-b border-border last:border-0 hover:bg-surface-2"
                      >

                        <td className="px-6 py-5 text-sm font-medium text-text">
                          {
                            getInvoiceId(
                              invoice
                            )
                          }
                        </td>

                        <td className="px-6 py-5 text-sm text-text-secondary">
                          {
                            invoice.customer
                          }
                        </td>

                        <td className="px-6 py-5 font-semibold text-text">
                          {money(
                            getTotal(
                              invoice
                            )
                          )}
                        </td>

                        <td className="px-6 py-5 font-semibold text-green-600">
                          {money(
                            getPaidAmount(
                              invoice
                            )
                          )}
                        </td>

                        <td className="px-6 py-5 font-semibold text-orange-600">
                          {money(
                            getRemainingAmount(
                              invoice
                            )
                          )}
                        </td>

                        <td className="px-6 py-5">

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClass(
                              status
                            )}`}
                          >

                            {getStatusIcon(
                              status
                            )}

                            {
                              status
                            }

                          </span>

                        </td>

                        <td className="px-6 py-5 text-sm text-text-secondary">
                          {formatDate(
                            invoice.created_at
                          )}
                        </td>

                        <td className="px-6 py-5">

                          <button
                            type="button"
                            onClick={() =>
                              setSelectedInvoice(
                                invoice
                              )
                            }
                            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-text transition hover:border-primary hover:bg-surface-2"
                          >

                            <Eye className="h-4 w-4" />

                            View

                          </button>

                        </td>

                      </tr>
                    );
                  }
                )

              )}

            </tbody>

          </table>

        </div>

      </div>

      {/* ======================================================
          DETAILS MODAL
      ====================================================== */}

      {selectedInvoice && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 text-text shadow-2xl">

            {/* HEADER */}

            <div className="mb-6 flex items-center justify-between">

              <div>

                <h2 className="text-2xl font-bold">
                  Invoice Details
                </h2>

                <p className="mt-1 text-sm text-text-secondary">
                  Invoice #
                  {
                    getInvoiceId(
                      selectedInvoice
                    )
                  }
                </p>

              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedInvoice(
                    null
                  )
                }
                disabled={
                  paying ||
                  updating
                }
                className="rounded-lg p-2 text-text-secondary hover:bg-surface-2 disabled:opacity-50"
              >
                <X className="h-6 w-6" />
              </button>

            </div>

            {/* CUSTOMER */}

            <div className="mb-6 rounded-xl border border-border bg-surface-2 p-4">

              <p className="text-xs text-text-secondary">
                Customer
              </p>

              <p className="mt-1 text-lg font-semibold">
                {
                  selectedInvoice.customer
                }
              </p>

              {selectedInvoice.customer_phone && (
                <p className="mt-1 text-sm text-text-secondary">
                  {
                    selectedInvoice.customer_phone
                  }
                </p>
              )}

            </div>

            {/* PAYMENT SUMMARY */}

            <div className="mb-6 grid gap-4 sm:grid-cols-3">

              <div className="rounded-xl border border-border p-4">

                <p className="text-xs text-text-secondary">
                  Invoice Total
                </p>

                <p className="mt-1 text-xl font-bold">
                  {money(
                    getTotal(
                      selectedInvoice
                    )
                  )}
                </p>

              </div>

              <div className="rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">

                <p className="text-xs text-green-700 dark:text-green-400">
                  Paid
                </p>

                <p className="mt-1 text-xl font-bold text-green-600">
                  {money(
                    getPaidAmount(
                      selectedInvoice
                    )
                  )}
                </p>

              </div>

              <div className="rounded-xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">

                <p className="text-xs text-orange-700 dark:text-orange-400">
                  Remaining
                </p>

                <p className="mt-1 text-xl font-bold text-orange-600">
                  {money(
                    getRemainingAmount(
                      selectedInvoice
                    )
                  )}
                </p>

              </div>

            </div>

            {/* DUE DATE */}

            {getRemainingAmount(
              selectedInvoice
            ) > 0 && (

              <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-4">

                <p className="text-sm font-semibold text-orange-800">
                  Payment Due Date
                </p>

                <p className="mt-1 text-sm text-orange-700">
                  {formatDueDate(
                    selectedInvoice.payment_due_date
                  )}
                </p>

              </div>

            )}

            {/* PAY REMAINING */}

            {selectedInvoice.status ===
              "Pending" &&
              getRemainingAmount(
                selectedInvoice
              ) > 0 && (

                <button
                  type="button"
                  disabled={
                    paying ||
                    updating
                  }
                  onClick={
                    handleOnlinePayment
                  }
                  className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2B6F79] px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >

                  <CreditCard className="h-5 w-5" />

                  {paying
                    ? "Opening Razorpay..."
                    : `Pay Remaining ${money(
                        getRemainingAmount(
                          selectedInvoice
                        )
                      )}`}

                </button>
              )}

            {/* PAID MESSAGE */}

            {getRemainingAmount(
              selectedInvoice
            ) <= 0 && (

              <div className="mb-6 rounded-xl border border-green-300 bg-green-50 p-4">

                <div className="flex items-center gap-2 font-semibold text-green-700">

                  <CheckCircle2 className="h-5 w-5" />

                  Invoice Fully Paid

                </div>

                <p className="mt-1 text-sm text-green-700">
                  Total amount of{" "}
                  {money(
                    getTotal(
                      selectedInvoice
                    )
                  )}{" "}
                  has been received.
                </p>

              </div>

            )}

            {/* STATUS */}

            <div className="mb-6">

              <label className="mb-2 block text-sm font-semibold">
                Invoice Status
              </label>

              <div className="grid grid-cols-3 gap-3">

                <button
                  type="button"
                  disabled={
                    updating ||
                    paying
                  }
                  onClick={() =>
                    handleStatusChange(
                      "Pending"
                    )
                  }
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                    selectedInvoice.status ===
                    "Pending"
                      ? "border-yellow-500 bg-yellow-500/10 text-yellow-600"
                      : "border-border text-text-secondary hover:bg-surface-2"
                  }`}
                >
                  <Clock3 className="h-4 w-4" />
                  Pending
                </button>

                <button
                  type="button"
                  disabled={
                    updating ||
                    paying
                  }
                  onClick={() =>
                    handleStatusChange(
                      "Paid"
                    )
                  }
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                    selectedInvoice.status ===
                    "Paid"
                      ? "border-green-500 bg-green-500/10 text-green-600"
                      : "border-border text-text-secondary hover:bg-surface-2"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Paid
                </button>

                <button
                  type="button"
                  disabled={
                    updating ||
                    paying
                  }
                  onClick={() =>
                    handleStatusChange(
                      "Cancelled"
                    )
                  }
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                    selectedInvoice.status ===
                    "Cancelled"
                      ? "border-red-500 bg-red-500/10 text-red-600"
                      : "border-border text-text-secondary hover:bg-surface-2"
                  }`}
                >
                  <Ban className="h-4 w-4" />
                  Cancelled
                </button>

              </div>

              {updating && (
                <p className="mt-2 text-sm text-text-secondary">
                  Updating...
                </p>
              )}

            </div>

            {/* PRODUCTS */}

            <div className="overflow-hidden rounded-xl border border-border">

              <div className="overflow-x-auto">

                <table className="w-full min-w-[500px]">

                  <thead className="bg-surface-2">

                    <tr>

                      <th className="px-4 py-3 text-left text-sm font-semibold">
                        Product
                      </th>

                      <th className="px-4 py-3 text-center text-sm font-semibold">
                        Qty
                      </th>

                      <th className="px-4 py-3 text-right text-sm font-semibold">
                        Price
                      </th>

                      <th className="px-4 py-3 text-right text-sm font-semibold">
                        Amount
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {selectedInvoice.items?.map(
                      (
                        item,
                        index
                      ) => {

                        const quantity =
                          Number(
                            item.quantity ??
                              0
                          );

                        const price =
                          Number(
                            item.price ??
                              0
                          );

                        return (
                          <tr
                            key={index}
                            className="border-t border-border"
                          >

                            <td className="px-4 py-4 text-sm">
                              {
                                item.product
                              }
                            </td>

                            <td className="px-4 py-4 text-center text-sm text-text-secondary">
                              {
                                quantity
                              }
                            </td>

                            <td className="px-4 py-4 text-right text-sm text-text-secondary">
                              {money(
                                price
                              )}
                            </td>

                            <td className="px-4 py-4 text-right text-sm font-semibold">
                              {money(
                                quantity *
                                  price
                              )}
                            </td>

                          </tr>
                        );
                      }
                    )}

                  </tbody>

                </table>

              </div>

            </div>

            {/* CLOSE */}

            <div className="mt-6 flex justify-end">

              <button
                type="button"
                onClick={() =>
                  setSelectedInvoice(
                    null
                  )
                }
                disabled={
                  paying ||
                  updating
                }
                className="rounded-xl bg-primary px-5 py-2.5 font-medium text-white hover:bg-primary-dark disabled:opacity-50"
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

    </>
  );
}

// ============================================================
// STATUS STYLE HELPERS
// ============================================================

function getStatusClass(
  status: InvoiceStatus
): string {
  switch (
    status
  ) {
    case "Paid":
      return "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400";

    case "Cancelled":
      return "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400";

    default:
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-400";
  }
}

function getStatusIcon(
  status: InvoiceStatus
) {
  if (
    status === "Paid"
  ) {
    return (
      <CheckCircle2 className="h-3.5 w-3.5" />
    );
  }

  if (
    status === "Cancelled"
  ) {
    return (
      <Ban className="h-3.5 w-3.5" />
    );
  }

  return (
    <Clock3 className="h-3.5 w-3.5" />
  );
}
