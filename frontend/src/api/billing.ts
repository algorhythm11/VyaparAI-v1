import api from "./axios";

import type {
  Invoice,
  PaymentMethod,
  InvoiceStatus,
} from "../types/invoice";

// ============================================================
// CREATE INVOICE
// ============================================================

export interface CreateInvoiceItem {
  product: string;
  product_id: string;
  quantity: number;
  price: number;
}

export interface CreateInvoiceData {
  customer: string;
  customer_id: string;

  customer_phone?: string;
  customer_email?: string;
  customer_address?: string;

  items: CreateInvoiceItem[];

  // Full original invoice amount.
  total: number;

  // Amount customer wants to pay NOW.
  initial_payment_amount: number;

  // Amount actually already received.
  //
  // Cash:
  // equals initial_payment_amount.
  //
  // Online:
  // remains 0 until Razorpay succeeds.
  paid_amount: number;

  outstanding?: number;

  remaining_amount?: number;

  payment_due_date?: string;

  status: InvoiceStatus;

  payment_method: PaymentMethod;

  // Tells BillingPage to open Razorpay
  // immediately after invoice creation.
  openRazorpay?: boolean;

  // Exact amount to collect now.
  razorpayAmount?: number;
}

// ============================================================
// RAZORPAY ORDER
// ============================================================

export interface RazorpayOrder {
  key_id: string;
  order_id: string;

  // Paise.
  amount: number;

  currency: string;

  invoice_id: string;
  customer: string;

  // Rupees.
  remaining_amount?: number;
}

// ============================================================
// RAZORPAY VERIFY
// ============================================================

export interface RazorpayPaymentVerification {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayVerificationResponse {
  success: boolean;
  message: string;
  amount_paid?: number;
  payment_id?: string;
  invoice: Invoice;
}

// ============================================================
// GET INVOICES
// ============================================================

export const getInvoices =
  async (): Promise<Invoice[]> => {
    const response =
      await api.get<Invoice[]>(
        "/billing/"
      );

    return response.data;
  };

// ============================================================
// CREATE INVOICE
// ============================================================

export const createInvoice =
  async (
    data: CreateInvoiceData
  ): Promise<Invoice> => {
    const payload: CreateInvoiceData = {
      ...data,

      total: Number(
        data.total
      ),

      initial_payment_amount:
        Number(
          data.initial_payment_amount
        ),

      paid_amount:
        Number(
          data.paid_amount
        ),

      outstanding:
        data.outstanding !==
        undefined
          ? Number(
              data.outstanding
            )
          : Math.max(
              0,
              Number(
                data.total
              ) -
                Number(
                  data.paid_amount
                )
            ),

      remaining_amount:
        data.remaining_amount !==
        undefined
          ? Number(
              data.remaining_amount
            )
          : Math.max(
              0,
              Number(
                data.total
              ) -
                Number(
                  data.paid_amount
                )
            ),

      razorpayAmount:
        data.razorpayAmount !==
        undefined
          ? Number(
              data.razorpayAmount
            )
          : 0,
    };

    console.log(
      "CREATE INVOICE PAYLOAD:",
      JSON.stringify(
        payload,
        null,
        2
      )
    );

    const response =
      await api.post<Invoice>(
        "/billing/",
        payload
      );

    return response.data;
  };

// ============================================================
// STATUS
// ============================================================

export const updateInvoiceStatus =
  async (
    invoiceId: string,
    status: InvoiceStatus
  ): Promise<Invoice> => {
    const response =
      await api.patch<Invoice>(
        `/billing/${invoiceId}/status`,
        null,
        {
          params: {
            status,
          },
        }
      );

    return response.data;
  };

// ============================================================
// CREATE RAZORPAY ORDER
// ============================================================

export const createRazorpayOrder =
  async (
    invoiceId: string
  ): Promise<RazorpayOrder> => {
    if (!invoiceId) {
      throw new Error(
        "Invoice ID is required."
      );
    }

    const response =
      await api.post<RazorpayOrder>(
        `/billing/${invoiceId}/payment/order`
      );

    return response.data;
  };

// ============================================================
// VERIFY RAZORPAY
// ============================================================

export const verifyRazorpayPayment =
  async (
    invoiceId: string,
    payment: RazorpayPaymentVerification
  ): Promise<RazorpayVerificationResponse> => {
    if (!invoiceId) {
      throw new Error(
        "Invoice ID is required."
      );
    }

    const response =
      await api.post<RazorpayVerificationResponse>(
        `/billing/${invoiceId}/payment/verify`,
        payment
      );

    return response.data;
  };