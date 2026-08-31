import type { Customer } from "../types/customer";

export const customerData: Customer[] = [
  {
    id: 1,
    name: "Rahul Sharma",
    phone: "9876543210",
    email: "rahul@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 15000,
    outstanding: 1200,
    paymentStatus: "Pending",
  },
  {
    id: 2,
    name: "Amit Kumar",
    phone: "9876543211",
    email: "amit@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 8500,
    outstanding: 0,
    paymentStatus: "Paid",
  },
  {
    id: 3,
    name: "Priya Singh",
    phone: "9876543212",
    email: "priya@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 22000,
    outstanding: 3500,
    paymentStatus: "Pending",
  },
];

export default customerData;