import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "/api";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("hela_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("hela_token");
      if (window.location.pathname !== "/login") {
        alert("Sesi login Anda telah kedaluwarsa. Silakan masuk kembali.");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);
