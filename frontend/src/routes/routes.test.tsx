import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AppRoutes from "./AppRoutes";
import { renderWithRouter } from "../test/renderWithRouter";

describe("routes", () => {
  it("renders login page", () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/login"] });
    expect(
      screen.getByRole("heading", { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it("renders register page", () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/register"] });
    expect(
      screen.getByRole("heading", { name: /create your account/i }),
    ).toBeInTheDocument();
  });

  it("redirects unauthenticated users to /login for protected routes", async () => {
    renderWithRouter(<AppRoutes />, {
      initialEntries: ["/issues"],
      authStatus: "anonymous",
    });

    expect(
      await screen.findByRole("heading", { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it("renders not found page", () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/does-not-exist"] });
    expect(
      screen.getByRole("heading", { name: /404 - page not found/i }),
    ).toBeInTheDocument();
  });
});
