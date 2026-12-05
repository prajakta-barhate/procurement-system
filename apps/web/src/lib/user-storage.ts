const STORAGE_KEY = 'procurement.currentUserId';

// Storage can be unavailable (private mode, sandboxed frames); the app still works without it.
export function readStoredUserId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeUserId(id: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Selection then lasts only until reload.
  }
}
