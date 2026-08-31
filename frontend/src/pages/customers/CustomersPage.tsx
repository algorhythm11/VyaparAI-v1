import { useMemo, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import DashboardLayout from "../../components/layout/DashboardLayout";

import CustomerHeader from "../../components/customers/CustomerHeader";
import CustomerStats from "../../components/customers/CustomerStats";
import CustomerTable from "../../components/customers/CustomerTable";
import CustomerForm from "../../components/customers/CustomerForm";
import DeleteCustomerModal from "../../components/customers/DeleteCustomerModal";

import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "../../api/customers";

export default function CustomersPage() {
  const queryClient = useQueryClient();

  // =========================================================
  // CUSTOMER QUERY
  // =========================================================

  const {
    data: customers = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["customers"],
    queryFn: getCustomers,
  });

  // =========================================================
  // SEARCH
  // =========================================================

  const [search, setSearch] = useState("");

  // =========================================================
  // CUSTOMER FORM
  // =========================================================

  const [showForm, setShowForm] =
    useState(false);

  const [editingCustomer, setEditingCustomer] =
    useState<null | (typeof customers)[number]>(
      null
    );

  // =========================================================
  // DELETE MODAL
  // =========================================================

  const [showDelete, setShowDelete] =
    useState(false);

  const [selectedCustomer, setSelectedCustomer] =
    useState<null | (typeof customers)[number]>(
      null
    );

  // =========================================================
  // FILTER
  // =========================================================

  const filteredCustomers = useMemo(() => {
    const value =
      search.trim().toLowerCase();

    if (!value) {
      return customers;
    }

    return customers.filter(
      (customer) => {
        const name =
          customer.name
            ?.toLowerCase() ?? "";

        const phone =
          customer.phone ?? "";

        const email =
          customer.email
            ?.toLowerCase() ?? "";

        return (
          name.includes(value) ||
          phone.includes(search) ||
          email.includes(value)
        );
      }
    );
  }, [customers, search]);

  // =========================================================
  // CREATE CUSTOMER
  // =========================================================

  const createMutation = useMutation({
    mutationFn: createCustomer,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["customers"],
      });

      setShowForm(false);
      setEditingCustomer(null);
    },

    onError: (error) => {
      console.error(
        "Create customer error:",
        error
      );

      alert(
        error instanceof Error
          ? error.message
          : "Unable to create customer."
      );
    },
  });

  // =========================================================
  // UPDATE CUSTOMER
  // =========================================================

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Parameters<
        typeof updateCustomer
      >[1];
    }) =>
      updateCustomer(id, data),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["customers"],
      });

      setShowForm(false);
      setEditingCustomer(null);
    },

    onError: (error) => {
      console.error(
        "Update customer error:",
        error
      );

      alert(
        error instanceof Error
          ? error.message
          : "Unable to update customer."
      );
    },
  });

  // =========================================================
  // DELETE CUSTOMER
  // =========================================================

  const deleteMutation = useMutation({
    mutationFn: deleteCustomer,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["customers"],
      });

      setSelectedCustomer(null);
      setShowDelete(false);
    },

    onError: (error) => {
      console.error(
        "Delete customer error:",
        error
      );

      alert(
        error instanceof Error
          ? error.message
          : "Unable to delete customer."
      );
    },
  });

  // =========================================================
  // SAVE CUSTOMER
  // =========================================================

  const handleSaveCustomer = async (
    customer: typeof customers[number]
  ) => {
    const customerData = {
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      email:
        customer.email?.trim() ||
        undefined,
      address:
        customer.address?.trim() ||
        undefined,
    };

    if (!customerData.name) {
      alert(
        "Customer name is required."
      );
      return;
    }

    if (!customerData.phone) {
      alert(
        "Customer phone number is required."
      );
      return;
    }

    if (
      !/^\d{10}$/.test(
        customerData.phone
      )
    ) {
      alert(
        "Please enter a valid 10 digit phone number."
      );
      return;
    }

    if (editingCustomer) {
      await updateMutation.mutateAsync({
        id: String(
          editingCustomer.id
        ),
        data: customerData,
      });

      return;
    }

    await createMutation.mutateAsync(
      customerData
    );
  };

  // =========================================================
  // DELETE
  // =========================================================

  const handleDeleteCustomer = async () => {
    if (!selectedCustomer) {
      return;
    }

    await deleteMutation.mutateAsync(
      String(selectedCustomer.id)
    );
  };

  // =========================================================
  // LOADING
  // =========================================================

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />

            <p className="text-text-secondary">
              Loading customers...
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // =========================================================
  // ERROR
  // =========================================================

  if (isError) {
    return (
      <DashboardLayout>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">

          <h2 className="text-lg font-semibold text-red-700">
            Unable to load customers
          </h2>

          <p className="mt-2 text-sm text-red-600">
            Please check that the backend is running
            and the customer API endpoint is available.
          </p>

          {error instanceof Error && (
            <p className="mt-2 text-xs text-red-500">
              {error.message}
            </p>
          )}

          <button
            type="button"
            onClick={() =>
              queryClient.invalidateQueries({
                queryKey: ["customers"],
              })
            }
            className="mt-4 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Try Again
          </button>

        </div>
      </DashboardLayout>
    );
  }

  // =========================================================
  // MAIN
  // =========================================================

  return (
    <DashboardLayout>

      <div className="space-y-8">

        {/* HEADER */}

        <CustomerHeader
          search={search}
          onSearchChange={setSearch}
          onAddCustomer={() => {
            setEditingCustomer(null);
            setShowForm(true);
          }}
        />

        {/* STATS */}

        <CustomerStats
          customers={filteredCustomers}
        />

        {/* TABLE */}

        <CustomerTable
          customers={filteredCustomers}

          onEdit={(customer) => {
            setEditingCustomer(customer);
            setShowForm(true);
          }}

          onDelete={(customer) => {
            setSelectedCustomer(customer);
            setShowDelete(true);
          }}
        />

        {/* CUSTOMER FORM */}

        <CustomerForm
          open={showForm}
          customer={editingCustomer}

          onClose={() => {
            if (
              createMutation.isPending ||
              updateMutation.isPending
            ) {
              return;
            }

            setEditingCustomer(null);
            setShowForm(false);
          }}

          onSave={handleSaveCustomer}
        />

        {/* DELETE MODAL */}

        <DeleteCustomerModal
          open={showDelete}

          customerName={
            selectedCustomer?.name ??
            ""
          }

          onCancel={() => {
            if (
              deleteMutation.isPending
            ) {
              return;
            }

            setSelectedCustomer(null);
            setShowDelete(false);
          }}

          onDelete={
            handleDeleteCustomer
          }
        />

      </div>

    </DashboardLayout>
  );
}