import {
  Pencil,
  Trash2,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";
import type { Customer } from "../../types/customer";

interface CustomerRowProps {
  customer: Customer;
  onEdit: (customer: Customer) => void;
  onDelete: (customer: Customer) => void;
}

export default function CustomerRow({
  customer,
  onEdit,
  onDelete,
}: CustomerRowProps) {
  const normalizedStatus = String(
    customer.paymentStatus || "pending"
  ).toLowerCase();

  const statusConfig = {
    paid: {
      label: "Paid",
      className:
        "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400",
    },
    pending: {
      label: "Pending",
      className:
        "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-400",
    },
    cancelled: {
      label: "Cancelled",
      className:
        "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400",
    },
  };

  const currentStatus =
    statusConfig[
      normalizedStatus as keyof typeof statusConfig
    ] || statusConfig.pending;

  const totalPurchase = Number(customer.totalPurchase || 0);
  const outstanding = Number(customer.outstanding || 0);

  return (
    <tr className="border-b border-border last:border-0 hover:bg-surface-2 transition-colors">
      {/* CUSTOMER */}
      <td className="px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
            {customer.name?.charAt(0)?.toUpperCase() || "C"}
          </div>

          <div className="min-w-0">
            <p className="truncate font-semibold text-text">
              {customer.name || "Unknown Customer"}
            </p>

            {customer.phone && (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
                <Phone className="h-3 w-3" />
                <span>{customer.phone}</span>
              </div>
            )}
          </div>
        </div>
      </td>

      {/* EMAIL */}
      <td className="px-6 py-5">
        {customer.email ? (
          <div className="flex items-center gap-2 text-sm text-text-secondary">
            <Mail className="h-4 w-4 shrink-0" />
            <span className="max-w-[220px] truncate">
              {customer.email}
            </span>
          </div>
        ) : (
          <span className="text-sm text-text-secondary">—</span>
        )}
      </td>

      {/* ADDRESS */}
      <td className="px-6 py-5">
        {customer.address ? (
          <div className="flex max-w-[220px] items-start gap-2 text-sm text-text-secondary">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />

            <span className="line-clamp-2">
              {customer.address}
            </span>
          </div>
        ) : (
          <span className="text-sm text-text-secondary">—</span>
        )}
      </td>

      {/* TOTAL PURCHASE */}
      <td className="px-6 py-5">
        <span className="font-semibold text-text">
          ₹{totalPurchase.toLocaleString("en-IN")}
        </span>
      </td>

      {/* OUTSTANDING */}
      <td className="px-6 py-5">
        <span
          className={`font-semibold ${
            outstanding > 0
              ? "text-red-600 dark:text-red-400"
              : "text-green-600 dark:text-green-400"
          }`}
        >
          ₹{outstanding.toLocaleString("en-IN")}
        </span>
      </td>

      {/* PAYMENT STATUS */}
      <td className="px-6 py-5">
        <span
          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${currentStatus.className}`}
        >
          {currentStatus.label}
        </span>
      </td>

      {/* ACTIONS */}
      <td className="px-6 py-5">
        <div className="flex items-center gap-2">
          {/* EDIT */}
          <button
            type="button"
            onClick={() => onEdit(customer)}
            className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-text transition hover:border-primary hover:bg-surface-2"
            title="Edit customer"
          >
            <Pencil className="h-4 w-4" />
          </button>

          {/* DELETE */}
          <button
            type="button"
            onClick={() => onDelete(customer)}
            className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
            title="Delete customer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}