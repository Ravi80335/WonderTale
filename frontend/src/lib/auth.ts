// lib/auth.ts — UUID-based temporary identity (Spec §README Authentication)

const USER_ID_KEY = 'wt_user_id';

export function getUserId(): string | null {
  return localStorage.getItem(USER_ID_KEY);
}

export function initUserId(): string {
  let id = localStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(USER_ID_KEY, id);
  }
  return id;
}
