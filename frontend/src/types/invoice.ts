export type InvoiceStatus =
  | "Pending"
  | "Paid"
  | "Cancelled";

export type PaymentMethod =
  | "Cash"
  | "UPI"
  | "Card"
  | "Bank Transfer"
  | "Razorpay";

export interface InvoiceItem {
  product: string;
  product_id: string;
  quantity: number;
  price: number;
}

export interface Invoice {
  id?: string;
  _id?: string;

  customer: string;
  customer_id: string;

  customer_phone?: string;
  customer_email?: string;
  customer_address?: string;

  items: InvoiceItem[];

  // Full original invoice amount.
  total: number;

  // Money actually received.
  paid_amount?: number;

  // Money still due.
  outstanding?: number;

  outstanding_amount?: number;

  // Amount customer intended to pay
  // at invoice creation.
  initial_payment_amount?: number;

  // True while first online payment
  // is waiting for verification.
  initial_payment_pending?: boolean;

  initial_payment_paid_at?: string;

  // Customer promise date.
  payment_due_date?: string;

  status: InvoiceStatus;

  payment_method: PaymentMethod;

  payment_status?: string;
  payment_gateway?: string;

  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;

  created_at?: string;
  updated_at?: string;
}