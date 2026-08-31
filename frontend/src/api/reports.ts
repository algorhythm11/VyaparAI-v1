import api from "./axios";

export const getSalesReport = async () => (await api.get("/reports/sales")).data;
export const getDailySales = async () => (await api.get("/reports/daily")).data;
export const getMonthlySales = async () => (await api.get("/reports/monthly")).data;
export const getMonthlyRevenue = async () => (await api.get("/reports/revenue")).data;
export const getProductAnalytics = async () => (await api.get("/reports/products")).data;
export const getCategoryAnalytics = async () => (await api.get("/reports/categories")).data;
export const getRecentTransactions = async () => (await api.get("/reports/transactions")).data;

