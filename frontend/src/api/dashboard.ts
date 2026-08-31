import api from "./axios";

export const getDashboard = async () => {
  const response = await api.get("/dashboard");
  return response.data;
};

export const getRevenueChart = async () => {
  const response = await api.get("/dashboard/revenue");
  return response.data;
};

