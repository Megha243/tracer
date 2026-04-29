import { setupServer } from "msw/node";

export const server = setupServer();

export const API_BASE =
  import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:8000/api/v1";
