/**
 * User identity — simple UUID-based temporary auth.
 *
 * Generates a UUID v4 on first visit, stores in localStorage.
 * Used as user_id across WebSocket sessions and backend persistence.
 * Will be replaced with real auth (e.g. Firebase Auth) in the future.
 */

const STORAGE_KEY = "wondertale_user_id";

/** Get or create a persistent user ID */
export function getUserId(): string {
  let id = localStorage.getItem(STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, id);
  }
  return id;
}

/** Clear user identity (for logout / reset) */
export function clearUserId(): void {
  localStorage.removeItem(STORAGE_KEY);
}
