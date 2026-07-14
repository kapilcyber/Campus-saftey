import axios from "axios";
import { useAuthStore } from "@/stores/authStore";

export const api = axios.create({
  baseURL: "/api/v1",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Let the browser set multipart boundary for file uploads
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url ?? "";
    // Only clear session on protected routes — not failed /auth/me during stale-token hydrate
    if (error.response?.status === 401 && !url.includes("/auth/")) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);
