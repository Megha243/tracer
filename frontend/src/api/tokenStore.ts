type Listener = (token: string | null) => void;

let accessToken: string | null = null;
const listeners = new Set<Listener>();
const STORAGE_KEY = "tracer.accessToken";

function canUseStorage(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readFromStorage(): string | null {
  if (!canUseStorage()) return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeToStorage(token: string | null): void {
  if (!canUseStorage()) return;
  try {
    if (token) window.localStorage.setItem(STORAGE_KEY, token);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures (private mode/quota/etc.)
  }
}

// Initialize in-memory token from persisted storage.
accessToken = readFromStorage();

export const tokenStore = {
  get: (): string | null => accessToken,
  set: (token: string | null): void => {
    accessToken = token;
    writeToStorage(token);
    listeners.forEach((l) => l(token));
  },
  clear: (): void => {
    accessToken = null;
    writeToStorage(null);
    listeners.forEach((l) => l(null));
  },
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
