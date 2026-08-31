import {
  useMemo,
  useState,
} from "react";

import {
  CheckCircle2,
} from "lucide-react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import BillingHeader from "../../components/billing/BillingHeader";
import InvoiceTable from "../../components/billing/InvoiceTable";
import InvoiceForm from "../../components/billing/InvoiceForm";

import {
  createInvoice,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from "../../api/billing";

import { useBilling } from "../../hooks/useBilling";

import type { Invoice } from "../../types/invoice";


// ============================================================
// HELPERS
// ============================================================

const money = (
  value: unknown
) =>
  `₹${Number(
    value ?? 0
  ).toLocaleString(
    "en-IN",
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }
  )}`;

const invoiceId = (
  invoice: Invoice
) =>
  String(
    invoice.id ??
      invoice._id ??
      ""
  );

const paidAmount = (
  invoice: Invoice
) => {
  const total =
    Number(
      invoice.total ?? 0
    );

  const paid =
    Number(
      invoice.paid_amount ?? 0
    );

  return Math.max(
    0,
    Math.min(
      paid,
      total
    )
  );
};

const remainingAmount = (
  invoice: Invoice
) => {
  return Math.max(
    0,
    Number(
      (
        Number(
          invoice.total ?? 0
        ) -
        paidAmount(
          invoice
        )
      ).toFixed(2)
    )
  );
};

const productsText = (
  invoice: Invoice
) => {
  if (
    !Array.isArray(
      invoice.items
    )
  ) {
    return "—";
  }

  return invoice.items
    .map(
      (
        item
      ) =>
        Number(
          item.quantity ?? 0
        ) > 1
          ? `${item.product} × ${item.quantity}`
          : item.product
    )
    .join(", ");
};

const formatDate = (
  value?: string
) => {
  if (!value) {
    return "—";
  }

  const date =
    new Date(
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

const dueDate = (
  value?: string
) => {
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
// RAZORPAY
// ============================================================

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

        script.async =
          true;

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


// ============================================================
// PAGE
// ============================================================

export default function BillingPage() {
  const {
    data: invoices = [],
    refetch,
    isLoading,
    isError,
  } = useBilling();

  const [
    showForm,
    setShowForm,
  ] = useState(false);

  const [
    processing,
    setProcessing,
  ] = useState(false);


  // ==========================================================
  // STATS
  // ==========================================================

  const stats =
    useMemo(() => {
      const active =
        invoices.filter(
          (
            invoice
          ) =>
            invoice.status !==
            "Cancelled"
        );

      const total =
        active.reduce(
          (
            sum,
            invoice
          ) =>
            sum +
            Number(
              invoice.total ??
                0
            ),
          0
        );

      const received =
        active.reduce(
          (
            sum,
            invoice
          ) =>
            sum +
            paidAmount(
              invoice
            ),
          0
        );

      const pending =
        active.reduce(
          (
            sum,
            invoice
          ) =>
            sum +
            remainingAmount(
              invoice
            ),
          0
        );

      return {
        total,
        received,
        pending,

        pendingInvoices:
          active.filter(
            (
              invoice
            ) =>
              remainingAmount(
                invoice
              ) > 0
          ),

        paidInvoices:
          active.filter(
            (
              invoice
            ) =>
              remainingAmount(
                invoice
              ) <= 0
          ),
      };
    }, [invoices]);


  // ==========================================================
  // CREATE + IMMEDIATE PAYMENT
  // ==========================================================

  const handleSaveInvoice =
    async (
      data: Parameters<
        React.ComponentProps<
          typeof InvoiceForm
        >["onSave"]
      >[0]
    ) => {

      try {
        setProcessing(
          true
        );

        console.log(
          "CREATING INVOICE:",
          data
        );

        // ------------------------------------------------------
        // CREATE INVOICE FIRST
        // ------------------------------------------------------

        const created =
          await createInvoice(
            {
              customer:
                data.customer,

              customer_id:
                data.customer_id,

              customer_phone:
                data.customer_phone,

              customer_email:
                data.customer_email,

              customer_address:
                data.customer_address,

              items:
                data.items,

              total:
                data.total,

              initial_payment_amount:
                data.initial_payment_amount,

              /*
               * CASH:
               * already received.
               *
               * ONLINE:
               * not received yet.
               */
              paid_amount:
                data.payment_method ===
                "Cash"
                  ? data.paid_amount
                  : 0,

              outstanding:
                data.payment_method ===
                "Cash"
                  ? data.remaining_amount
                  : data.total,

              remaining_amount:
                data.remaining_amount,

              payment_due_date:
                data.payment_due_date,

              status:
                data.status,

              payment_method:
                data.payment_method,
            }
          );

        console.log(
          "INVOICE CREATED:",
          created
        );

        // ------------------------------------------------------
        // REFRESH LIST
        // ------------------------------------------------------

        await refetch();

        // ------------------------------------------------------
        // CLOSE CREATE FORM
        // ------------------------------------------------------

        setShowForm(
          false
        );

        // ------------------------------------------------------
        // OPEN RAZORPAY IMMEDIATELY
        // ------------------------------------------------------

        if (
          data.openRazorpay &&
          data.payment_method !==
            "Cash" &&
          Number(
            data.razorpayAmount
          ) > 0
        ) {

          const id =
            invoiceId(
              created
            );

          if (!id) {
            throw new Error(
              "Invoice was created but no invoice ID was returned."
            );
          }

          /*
           * IMPORTANT:
           *
           * The backend reads the saved:
           *
           * initial_payment_amount
           *
           * and creates Razorpay for exactly that amount.
           */

          const order =
            await createRazorpayOrder(
              id
            );

          const expectedAmount =
            Number(
              data.razorpayAmount
            );

          const actualAmount =
            Number(
              order.remaining_amount ??
                Number(
                  order.amount
                ) /
                  100
            );

          if (
            Math.abs(
              actualAmount -
                expectedAmount
            ) >
            0.01
          ) {
            throw new Error(
              `Payment amount mismatch. Expected ${money(
                expectedAmount
              )}, Razorpay order is ${money(
                actualAmount
              )}.`
            );
          }

          const Razorpay =
            await loadRazorpay();

          const checkout =
            new Razorpay({
              key:
                order.key_id,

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
                `Initial payment for invoice ${id}`,

              order_id:
                order.order_id,

              prefill: {
                name:
                  created.customer ??
                  "",

                email:
                  created.customer_email ??
                  "",

                contact:
                  created.customer_phone ??
                  "",
              },

              notes: {
                invoice_id:
                  id,

                payment_type:
                  "initial",
              },

              theme: {
                color:
                  "#2B6F79",
              },

              handler:
                async (
                  response
                ) => {

                  try {
                    console.log(
                      "RAZORPAY SUCCESS:",
                      response
                    );

                    const verification =
                      await verifyRazorpayPayment(
                        id,
                        response
                      );

                    console.log(
                      "PAYMENT VERIFIED:",
                      verification
                    );

                    await refetch();

                    const updated =
                      verification.invoice;

                    const finalPaid =
                      paidAmount(
                        updated
                      );

                    const finalRemaining =
                      remainingAmount(
                        updated
                      );

                    if (
                      finalRemaining <=
                      0
                    ) {
                      alert(
                        `Payment successful. ${money(
                          finalPaid
                        )} received. Invoice is fully paid.`
                      );
                    } else {
                      alert(
                        `Payment successful. ${money(
                          finalPaid
                        )} received. ${money(
                          finalRemaining
                        )} remains pending.`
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
                      "BACKEND RESPONSE:",
                      error?.response
                        ?.data
                    );

                    const detail =
                      error?.response
                        ?.data
                        ?.detail;

                    alert(
                      detail ??
                        (
                          error instanceof
                          Error
                            ? error.message
                            : "Payment verification failed."
                        )
                    );

                    await refetch();

                  } finally {
                    setProcessing(
                      false
                    );
                  }
                },

              modal: {
                ondismiss:
                  () => {
                    setProcessing(
                      false
                    );
                  },
              },
            });

          checkout.open();

          return;
        }

        // ------------------------------------------------------
        // NORMAL CASH
        // ------------------------------------------------------

        alert(
          created.status ===
            "Paid"
            ? "Paid invoice created successfully."
            : "Invoice created successfully."
        );

      } catch (
        error: any
      ) {

        console.error(
          "CREATE INVOICE / PAYMENT ERROR:",
          error
        );

        console.error(
          "BACKEND RESPONSE:",
          error?.response
            ?.data
        );

        const detail =
          error?.response
            ?.data
            ?.detail;

        if (
          Array.isArray(
            detail
          )
        ) {

          alert(
            detail
              .map(
                (
                  item: any
                ) =>
                  `${
                    Array.isArray(
                      item?.loc
                    )
                      ? item.loc.join(
                          " → "
                        )
                      : "Error"
                  }: ${
                    item?.msg ??
                    "Invalid value"
                  }`
              )
              .join(
                "\n"
              )
          );

        } else {

          alert(
            detail ??
              (
                error instanceof
                Error
                  ? error.message
                  : "Unable to create invoice."
              )
          );
        }

      } finally {
        setProcessing(
          false
        );
      }
    };


  // ==========================================================
  // LOADING
  // ==========================================================

  if (
    isLoading
  ) {
    return (
      <DashboardLayout>

        <div className="flex min-h-[60vh] items-center justify-center">

          <p className="text-text-secondary">
            Loading billing...
          </p>

        </div>

      </DashboardLayout>
    );
  }


  // ==========================================================
  // ERROR
  // ==========================================================

  if (
    isError
  ) {
    return (
      <DashboardLayout>

        <div className="space-y-5">

          <BillingHeader
            onAdd={() =>
              setShowForm(
                true
              )
            }
          />

          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
            Unable to load billing data.
          </div>

          <InvoiceForm
            open={
              showForm
            }
            onClose={() =>
              setShowForm(
                false
              )
            }
            onSave={
              handleSaveInvoice
            }
          />

        </div>

      </DashboardLayout>
    );
  }


  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <DashboardLayout>

      <div className="space-y-8">

        {/* HEADER */}

        <BillingHeader
          onAdd={() =>
            setShowForm(
              true
            )
          }
        />

        {/* SUMMARY */}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">

            <p className="text-sm text-text-secondary">
              Total Sales
            </p>

            <p className="mt-2 text-2xl font-bold text-text">
              {money(
                stats.total
              )}
            </p>

            <p className="mt-1 text-xs text-text-secondary">
              All active invoices
            </p>

          </div>


          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">

            <p className="text-sm text-text-secondary">
              Amount Received
            </p>

            <p className="mt-2 text-2xl font-bold text-green-600">
              {money(
                stats.received
              )}
            </p>

            <p className="mt-1 text-xs text-text-secondary">
              Actually received
            </p>

          </div>


          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">

            <p className="text-sm text-text-secondary">
              Pending Amount
            </p>

            <p className="mt-2 text-2xl font-bold text-orange-600">
              {money(
                stats.pending
              )}
            </p>

            <p className="mt-1 text-xs text-text-secondary">
              Still to be collected
            </p>

          </div>


          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">

            <p className="text-sm text-text-secondary">
              Pending Invoices
            </p>

            <p className="mt-2 text-2xl font-bold text-text">
              {
                stats.pendingInvoices
                  .length
              }
            </p>

            <p className="mt-1 text-xs text-text-secondary">
              Customers with dues
            </p>

          </div>

        </div>


        {/* ==================================================
            ALL INVOICES
        ================================================== */}

        <section className="rounded-2xl border border-border bg-surface shadow-sm">

          <div className="border-b border-border p-6">

            <h2 className="text-xl font-bold text-text">
              All Invoices
            </h2>

            <p className="mt-1 text-sm text-text-secondary">
              Complete invoice history.
            </p>

          </div>

          <InvoiceTable
            invoices={
              invoices
            }
            onRefresh={
              refetch
            }
          />

        </section>


        {/* ==================================================
            PENDING PAYMENTS
        ================================================== */}

        <section className="rounded-2xl border border-border bg-surface shadow-sm">

          <div className="flex flex-col gap-3 border-b border-border p-6 sm:flex-row sm:items-center sm:justify-between">

            <div>

              <h2 className="text-xl font-bold text-text">
                Pending Payments
              </h2>

              <p className="mt-1 text-sm text-text-secondary">
                Customers who still have to pay.
              </p>

            </div>

            <div className="rounded-full bg-orange-100 px-4 py-2 text-sm font-bold text-orange-700">
              {money(
                stats.pending
              )}{" "}
              pending
            </div>

          </div>


          {stats.pendingInvoices
            .length ===
          0 ? (

            <div className="p-10 text-center">

              <CheckCircle2 className="mx-auto h-10 w-10 text-green-500" />

              <h3 className="mt-3 font-semibold">
                No pending payments
              </h3>

            </div>

          ) : (

            <div className="overflow-x-auto">

              <table className="w-full min-w-[1150px]">

                <thead className="border-b border-border bg-surface-2">

                  <tr className="text-left">

                    <th className="px-5 py-4 text-xs font-semibold">
                      Customer
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Phone
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Product
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Total
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold text-green-600">
                      Paid
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold text-orange-600">
                      Remaining
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold text-orange-600">
                      Due Date
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Invoice Date
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {stats.pendingInvoices.map(
                    (
                      invoice
                    ) => (

                      <tr
                        key={invoiceId(
                          invoice
                        )}
                        className="border-b border-border last:border-0 hover:bg-surface-2"
                      >

                        <td className="px-5 py-5">

                          <p className="font-semibold">
                            {
                              invoice.customer
                            }
                          </p>

                          <p className="mt-1 text-xs text-text-secondary">
                            #
                            {
                              invoiceId(
                                invoice
                              )
                            }
                          </p>

                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {
                            invoice.customer_phone ??
                            "—"
                          }
                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {productsText(
                            invoice
                          )}
                        </td>

                        <td className="px-5 py-5 font-semibold">
                          {money(
                            invoice.total
                          )}
                        </td>

                        <td className="px-5 py-5 font-semibold text-green-600">
                          {money(
                            paidAmount(
                              invoice
                            )
                          )}
                        </td>

                        <td className="px-5 py-5">

                          <span className="rounded-full bg-orange-100 px-3 py-1.5 text-sm font-bold text-orange-700">
                            {money(
                              remainingAmount(
                                invoice
                              )
                            )}
                          </span>

                        </td>

                        <td className="px-5 py-5 text-sm font-semibold text-orange-700">
                          {dueDate(
                            invoice.payment_due_date
                          )}
                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {formatDate(
                            invoice.created_at
                          )}
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          )}

        </section>


        {/* ==================================================
            PAYMENT HISTORY
        ================================================== */}

        <section className="rounded-2xl border border-border bg-surface shadow-sm">

          <div className="border-b border-border p-6">

            <h2 className="text-xl font-bold">
              Payment History
            </h2>

            <p className="mt-1 text-sm text-text-secondary">
              Fully paid invoices.
            </p>

          </div>

          {stats.paidInvoices.length ===
          0 ? (

            <div className="p-10 text-center text-sm text-text-secondary">
              No completed payments yet.
            </div>

          ) : (

            <div className="overflow-x-auto">

              <table className="w-full min-w-[900px]">

                <thead className="border-b border-border bg-surface-2">

                  <tr className="text-left">

                    <th className="px-5 py-4 text-xs font-semibold">
                      Customer
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Product
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Total
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold text-green-600">
                      Paid
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Method
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Date
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold">
                      Status
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {stats.paidInvoices.map(
                    (
                      invoice
                    ) => (

                      <tr
                        key={invoiceId(
                          invoice
                        )}
                        className="border-b border-border last:border-0 hover:bg-surface-2"
                      >

                        <td className="px-5 py-5 font-semibold">
                          {
                            invoice.customer
                          }
                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {productsText(
                            invoice
                          )}
                        </td>

                        <td className="px-5 py-5 font-semibold">
                          {money(
                            invoice.total
                          )}
                        </td>

                        <td className="px-5 py-5 font-semibold text-green-600">
                          {money(
                            paidAmount(
                              invoice
                            )
                          )}
                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {
                            invoice.payment_method
                          }
                        </td>

                        <td className="px-5 py-5 text-sm text-text-secondary">
                          {formatDate(
                            invoice.created_at
                          )}
                        </td>

                        <td className="px-5 py-5">

                          <span className="rounded-full bg-green-100 px-3 py-1.5 text-xs font-semibold text-green-700">
                            Paid
                          </span>

                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          )}

        </section>


        {/* CREATE FORM */}

        <InvoiceForm
          open={
            showForm
          }
          onClose={() => {
            if (
              !processing
            ) {
              setShowForm(
                false
              );
            }
          }}
          onSave={
            handleSaveInvoice
          }
        />

        {/* PROCESSING */}

        {processing && (

          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm">

            <div className="rounded-2xl bg-surface px-8 py-6 text-center shadow-xl">

              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-border border-t-primary" />

              <p className="mt-4 font-semibold">
                Opening secure payment...
              </p>

            </div>

          </div>

        )}

      </div>

    </DashboardLayout>
  );
}