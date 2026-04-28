import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import type { MemoryRouterProps } from "react-router-dom";
import { render } from "@testing-library/react";
import type { RenderOptions } from "@testing-library/react";

import { tokenStore } from "../api/tokenStore";

interface RenderWithRouterOptions
  extends Omit<RenderOptions, "wrapper"> {
  initialEntries?: MemoryRouterProps["initialEntries"];
  token?: string | null;
}

export function renderWithRouter(
  ui: ReactNode,
  {
    initialEntries = ["/"],
    token = null,
    ...renderOptions
  }: RenderWithRouterOptions = {},
) {
  function Wrapper({ children }: { children: ReactNode }) {
    tokenStore.set(token);
    return (
      <MemoryRouter initialEntries={initialEntries}>
        {children}
      </MemoryRouter>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}
