import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

const TOKEN_KEY = "access_token";

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    console.log(
      "API REQUEST:",
      config.method?.toUpperCase(),
      `${config.baseURL ?? ""}${config.url ?? ""}`,
    );

    if (config.data) {
      console.log(
        "API REQUEST DATA:",
        config.data,
      );
    }

    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => {
    console.log(
      "API RESPONSE:",
      response.status,
      response.config.url,
    );

    return response;
  },
  (error) => {
    console.error(
      "API ERROR:",
      error?.response?.status,
      error?.response?.data,
      error?.config?.url,
    );

    if (error?.response?.status === 401) {
      console.warn(
        "401 Unauthorized. Token may be missing or invalid.",
      );
    }

    return Promise.reject(error);
  },
);

export default api;