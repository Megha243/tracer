import { setupServer } from "msw/node";

export const server = setupServer();

// In CI we may not have Vite env injection; derive API base from env when set.
// Defaults to the local FastAPI dev URL.
export const API_BASE =
  process.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
