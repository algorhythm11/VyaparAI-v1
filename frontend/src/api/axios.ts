import axios from "axios";

const API = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://127.0.0.1:8000/api",

  headers: {
    "Content-Type": "application/json",
  },
});

// ============================================================
// REQUEST INTERCEPTOR
// ============================================================

API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("vyaparai_token");

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    console.log(
      "API REQUEST:",
      config.method?.toUpperCase(),
      `${config.baseURL}${config.url}`
    );

    // Show POST body for debugging invoice/payment requests
    if (
      config.method?.toLowerCase() === "post" ||
      config.method?.toLowerCase() === "put" ||
      config.method?.toLowerCase() === "patch"
    ) {
      console.log(
        "API REQUEST DATA:",
        JSON.stringify(config.data, null, 2)
      );
    }

    return config;
  },
  (error) => {
    console.error("API REQUEST SETUP ERROR:", error);
    return Promise.reject(error);
  }
);

// ============================================================
// RESPONSE INTERCEPTOR
// ============================================================

API.interceptors.response.use(
  (response) => {
    console.log(
      "API RESPONSE:",
      response.status,
      response.config?.url
    );

    return response;
  },

  (error) => {
    const responseData = error.response?.data;

    console.error("=================================");
    console.error("API ERROR");
    console.error("=================================");

    console.error(
      "Status:",
      error.response?.status
    );

    console.error(
      "URL:",
      error.config?.url
    );

    console.error(
      "Method:",
      error.config?.method
    );

    console.error(
      "Response:",
      responseData
    );

    console.error(
      "Response JSON:",
      JSON.stringify(
        responseData,
        null,
        2
      )
    );

    console.error(
      "Message:",
      error.message
    );

    console.error("=================================");

    // ========================================================
    // 401 - AUTHENTICATION
    // ========================================================

    if (error.response?.status === 401) {
      localStorage.removeItem(
        "vyaparai_token"
      );

      localStorage.removeItem(
        "vyaparai_user"
      );

      const currentPath =
        window.location.pathname;

      if (
        currentPath !== "/login" &&
        currentPath !== "/register"
      ) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export default API;