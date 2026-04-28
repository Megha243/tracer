import axios from "axios";

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { detail?: unknown; message?: unknown }
      | string
      | undefined;
    if (typeof data === "string") return data;
    if (data && typeof data === "object") {
      const nested = data.detail;
      if (typeof nested === "string") return nested;
      if (nested && typeof nested === "object") {
        const message = (nested as { message?: unknown }).message;
        if (typeof message === "string") return message;
      }
      if (typeof data.message === "string") return data.message;
    }
    if (error.code === "ECONNABORTED")
      return "Request timed out. Please try again.";
    if (!error.response)
      return "Cannot reach the server. Check your connection.";
  }
  return fallback;
}

export interface StatusTransitionError {
  message: string;
  from: string;
  to: string;
  allowed: string[];
}

export function extractStatusTransitionError(
  error: unknown,
): StatusTransitionError | null {
  if (!axios.isAxiosError(error)) return null;
  if (error.response?.status !== 422) return null;
  const data = error.response.data as { detail?: unknown } | undefined;
  const detail = data?.detail;
  if (!detail || typeof detail !== "object") return null;
  const { message, from, to, allowed } = detail as Record<string, unknown>;
  if (
    typeof message === "string" &&
    typeof from === "string" &&
    typeof to === "string" &&
    Array.isArray(allowed) &&
    allowed.every((a) => typeof a === "string")
  ) {
    return { message, from, to, allowed: allowed as string[] };
  }
  return null;
}
