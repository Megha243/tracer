type Listener = (value: boolean) => void;

let authed = false;
const listeners = new Set<Listener>();

export const authStore = {
  get: (): boolean => authed,
  set: (value: boolean): void => {
    authed = value;
    listeners.forEach((l) => l(value));
  },
  clear: (): void => {
    authed = false;
    listeners.forEach((l) => l(false));
  },
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
