import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AppRoutes from "./AppRoutes";
import { renderWithRouter } from "../test/renderWithRouter";

describe("routes", () => {
  it("renders login page", async () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/login"] });
    expect(
      await screen.findByRole("heading", { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it("renders register page", async () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/register"] });
    expect(
      await screen.findByRole("heading", { name: /create your account/i }),
    ).toBeInTheDocument();
  });

  it("redirects unauthenticated users to /login for protected routes", async () => {
    renderWithRouter(<AppRoutes />, {
      initialEntries: ["/"],
      authStatus: "anonymous",
    });

    expect(
      await screen.findByRole("heading", { name: /welcome back/i }),
    ).toBeInTheDocument();
  });

  it("renders not found page", async () => {
    renderWithRouter(<AppRoutes />, { initialEntries: ["/does-not-exist"] });
    expect(
      await screen.findByRole("heading", { name: /page not found/i }),
    ).toBeInTheDocument();
  });
});
