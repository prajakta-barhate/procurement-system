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

const SIGNED_OUT_KEY = 'procurement.signedOut';

/** Whether the demo user signed out (kept across reloads until they sign in again). */
export function readSignedOut(): boolean {
  try {
    return window.localStorage.getItem(SIGNED_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function storeSignedOut(signedOut: boolean): void {
  try {
    if (signedOut) window.localStorage.setItem(SIGNED_OUT_KEY, 'true');
    else window.localStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // Signing out then lasts only until reload.
  }
}
