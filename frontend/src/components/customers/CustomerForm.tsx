import {
  useEffect,
  useState,
} from "react";

import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";

import type { Customer } from "../../types/customer";

interface CustomerFormProps {
  open: boolean;
  customer: Customer | null;
  onClose: () => void;
  onSave: (customer: Customer) => void;
}

interface CustomerFormState {
  name: string;
  phone: string;
  email: string;
  address: string;
}

const EMPTY_FORM: CustomerFormState = {
  name: "",
  phone: "",
  email: "",
  address: "",
};

export default function CustomerForm({
  open,
  customer,
  onClose,
  onSave,
}: CustomerFormProps) {
  const [form, setForm] =
    useState<CustomerFormState>(
      EMPTY_FORM
    );

  useEffect(() => {
    if (!open) return;

    if (customer) {
      setForm({
        name: customer.name ?? "",
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        address:
          customer.address ?? "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, customer]);

  if (!open) return null;

  const updateField = (
    field: keyof CustomerFormState,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = (
      form.email ?? ""
    ).trim();
    const address = (
      form.address ?? ""
    ).trim();

    if (!name) {
      alert(
        "Customer name is required."
      );
      return;
    }

    if (!phone) {
      alert(
        "Customer phone number is required."
      );
      return;
    }

    const savedCustomer: Customer = {
      id:
        customer?.id ??
        Date.now(),

      name,
      phone,
      email,
      address,

      totalPurchase:
        customer?.totalPurchase ?? 0,

      outstanding:
        customer?.outstanding ?? 0,

      paymentStatus:
        customer?.paymentStatus ??
        "Paid",
    };

    onSave(savedCustomer);

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-surface p-6 text-text shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">
              {customer
                ? "Edit Customer"
                : "Add Customer"}
            </h2>

            <p className="mt-1 text-sm text-text-secondary">
              Store customer details for billing and payment tracking.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-text-secondary hover:bg-surface-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >
          <div>
            <label className="mb-2 block text-sm font-semibold">
              Customer Name *
            </label>

            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />

              <input
                value={form.name}
                onChange={(e) =>
                  updateField(
                    "name",
                    e.target.value
                  )
                }
                placeholder="Customer name"
                className="w-full rounded-xl border border-border bg-surface-2 py-3 pl-10 pr-4 text-text outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Phone Number *
            </label>

            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />

              <input
                value={form.phone}
                onChange={(e) =>
                  updateField(
                    "phone",
                    e.target.value
                  )
                }
                placeholder="+91 9876543210"
                className="w-full rounded-xl border border-border bg-surface-2 py-3 pl-10 pr-4 text-text outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Email
            </label>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />

              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  updateField(
                    "email",
                    e.target.value
                  )
                }
                placeholder="customer@gmail.com"
                className="w-full rounded-xl border border-border bg-surface-2 py-3 pl-10 pr-4 text-text outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Address
            </label>

            <div className="relative">
              <MapPin className="absolute left-3 top-4 h-4 w-4 text-text-secondary" />

              <textarea
                value={form.address}
                onChange={(e) =>
                  updateField(
                    "address",
                    e.target.value
                  )
                }
                placeholder="Customer address"
                rows={3}
                className="w-full rounded-xl border border-border bg-surface-2 py-3 pl-10 pr-4 text-text outline-none focus:border-primary"
              />
            </div>
          </div>

          {customer && (
            <div className="grid gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-text-secondary">
                  Total Purchase
                </p>

                <p className="font-bold">
                  ₹
                  {Number(
                    customer.totalPurchase ||
                      0
                  ).toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>

              <div>
                <p className="text-xs text-text-secondary">
                  Pending Payment
                </p>

                <p className="font-bold text-yellow-500">
                  ₹
                  {Number(
                    customer.outstanding ||
                      0
                  ).toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-5 py-2.5 font-semibold"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="rounded-xl bg-primary px-6 py-2.5 font-semibold text-white"
            >
              {customer
                ? "Update Customer"
                : "Add Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}