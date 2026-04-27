import { setupServer } from "msw/node";

export const server = setupServer();

export const API_BASE = "http://localhost:8000/api/v1";
