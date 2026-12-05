import axios from "axios";

export const TOKEN_KEY = "vacation.auth.token";
export const USER_KEY = "vacation.auth.user";

type UnauthorizedHandler = () => void;

let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  onUnauthorized = handler;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url ?? "");
    const isAuthFormRequest = url.includes("/auth/login") || url.includes("/auth/register");
    if (status === 401 && !isAuthFormRequest) {
      onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);
