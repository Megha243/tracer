import { afterAll, afterEach, beforeAll } from "vitest";

import { tokenStore } from "../api/tokenStore";
import { server } from "./server";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  server.resetHandlers();
  tokenStore.clear();
});

afterAll(() => {
  server.close();
});
