import type { Supplier } from "../types/supplier";

export const supplierData: Supplier[] = [
  {
    id: 1,
    name: "Sharma Traders",
    company: "Sharma Traders",
    phone: "9876500001",
    email: "sharma@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 75000,
    pendingPayment: 25000,
    paymentStatus: "pending",
  },
  {
    id: 2,
    name: "Kumar Enterprises",
    company: "Kumar Enterprises",
    phone: "9876500002",
    email: "kumar@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 45000,
    pendingPayment: 10000,
    paymentStatus: "pending",
  },
  {
    id: 3,
    name: "Rajasthan Wholesale",
    company: "Rajasthan Wholesale",
    phone: "9876500003",
    email: "rajasthanwholesale@gmail.com",
    address: "Jaipur, Rajasthan",
    totalPurchase: 30000,
    pendingPayment: 0,
    paymentStatus: "paid",
  },
];

export default supplierData;