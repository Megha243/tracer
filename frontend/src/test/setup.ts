import { afterAll, afterEach, beforeAll } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";

import { authStore } from "../auth/authStore";
import { server } from "./server";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  authStore.clear();
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});
