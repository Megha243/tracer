import { describe, expect, it, vi } from "vitest";

import { tokenStore } from "./tokenStore";

describe("tokenStore", () => {
  it("persists token to localStorage and restores on load", async () => {
    const originalWindow = globalThis.window;
    const store = new Map<string, string>();

    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
      configurable: true,
    });

    tokenStore.set("persisted");
    expect(store.get("tracer.accessToken")).toBe("persisted");

    // Simulate reload by re-importing the module
    const modPath = "./tokenStore";
    const { tokenStore: reloaded } = await import(modPath + "?reload=" + Date.now());
    expect(reloaded.get()).toBe("persisted");

    reloaded.clear();
    expect(store.get("tracer.accessToken")).toBeUndefined();

    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
    });
  });

  it("returns null when no token is set", () => {
    expect(tokenStore.get()).toBeNull();
  });

  it("stores and returns the token after set", () => {
    tokenStore.set("abc");
    expect(tokenStore.get()).toBe("abc");
  });

  it("clear() nullifies the token", () => {
    tokenStore.set("abc");
    tokenStore.clear();
    expect(tokenStore.get()).toBeNull();
  });

  it("notifies subscribers on set and clear", () => {
    const listener = vi.fn();
    tokenStore.subscribe(listener);

    tokenStore.set("t1");
    tokenStore.clear();

    expect(listener).toHaveBeenNthCalledWith(1, "t1");
    expect(listener).toHaveBeenNthCalledWith(2, null);
  });

  it("stops notifying after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = tokenStore.subscribe(listener);

    tokenStore.set("t1");
    unsubscribe();
    tokenStore.set("t2");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("t1");
  });
});
