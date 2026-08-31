import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from "../api/customers";

import type {
  CreateCustomerData,
  UpdateCustomerData,
} from "../api/customers";

export const CUSTOMER_QUERY_KEY = [
  "customers",
];

export const useCustomers = () => {
  return useQuery({
    queryKey: CUSTOMER_QUERY_KEY,
    queryFn: getCustomers,
  });
};

export const useCreateCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      data: CreateCustomerData
    ) => createCustomer(data),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: CUSTOMER_QUERY_KEY,
      });
    },
  });
};

export const useUpdateCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      customerId,
      data,
    }: {
      customerId: string;
      data: UpdateCustomerData;
    }) =>
      updateCustomer(
        customerId,
        data
      ),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: CUSTOMER_QUERY_KEY,
      });
    },
  });
};

export const useDeleteCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (customerId: string) =>
      deleteCustomer(customerId),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: CUSTOMER_QUERY_KEY,
      });
    },
  });
};