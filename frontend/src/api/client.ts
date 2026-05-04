import axios from "axios";
import type {
  AxiosError,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from "axios";

import type { RefreshResponse } from "../types/api";

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL,
  withCredentials: true,
});

// ─── CSRF: read csrf_token cookie and attach as X-CSRF-Token header ─────────

function getCsrfToken(): string | undefined {
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

api.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const token = getCsrfToken();
    if (token) {
      config.headers.set("X-CSRF-Token", token);
    }
  }
  return config;
});

declare module "axios" {
  export interface AxiosRequestConfig {
    skipAuthRefresh?: boolean;
  }
}

export type ApiRequestConfig = AxiosRequestConfig & {
  skipAuthRefresh?: boolean;
};

type RetriableConfig = InternalAxiosRequestConfig & {
  _retried?: boolean;
  skipAuthRefresh?: boolean;
};

let refreshPromise: Promise<string | null> | null = null;

function redirectToLogin(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.location.replace("/login");
  } catch {
    // Ignore non-browser/test navigation errors.
  }
}

async function refreshAccessToken(): Promise<string | null> {
  try {
    const { data } = await axios.post<RefreshResponse>(
      `${baseURL}/auth/refresh`,
      null,
      { withCredentials: true },
    );
    return data.access_token;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const isRefreshCall = original?.url?.includes("/auth/refresh") ?? false;
    const skipAuthRefresh = original?.skipAuthRefresh ?? false;

    if (
      status === 401 &&
      original &&
      !original._retried &&
      !isRefreshCall &&
      !skipAuthRefresh
    ) {
      original._retried = true;

      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });

      const newToken = await refreshPromise;
      if (newToken) return api.request(original);

      redirectToLogin();
    }

    return Promise.reject(error);
  },
);
