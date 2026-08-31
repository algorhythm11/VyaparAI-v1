import api from "./axios";
import type { Customer } from "../types/customer";

export type { Customer };

export interface CreateCustomerData {
  name: string;
  phone: string;
  email?: string;
  address?: string;
}

export interface UpdateCustomerData {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export const getCustomers = async (): Promise<Customer[]> => {
  const response = await api.get<Customer[]>("/customers/");
  return response.data;
};

export const getCustomer = async (
  customerId: string,
): Promise<Customer> => {
  const response = await api.get<Customer>(
    `/customers/${customerId}`,
  );

  return response.data;
};

export const createCustomer = async (
  data: CreateCustomerData,
): Promise<Customer> => {
  const response = await api.post<Customer>(
    "/customers/",
    data,
  );

  return response.data;
};

export const updateCustomer = async (
  customerId: string,
  data: UpdateCustomerData,
): Promise<Customer> => {
  const response = await api.put<Customer>(
    `/customers/${customerId}`,
    data,
  );

  return response.data;
};

export const deleteCustomer = async (
  customerId: string,
): Promise<void> => {
  await api.delete(
    `/customers/${customerId}`,
  );
};