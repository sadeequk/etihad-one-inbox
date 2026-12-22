import type { User } from './types';

const TOKEN_KEY = 'one-inbox-token';
export const USER_KEY = 'one-inbox-user';
const isBrowser = () => typeof window !== 'undefined';

export const session = {
  token(): string | null {
    return isBrowser() ? localStorage.getItem(TOKEN_KEY) : null;
  },
  user(): User | null {
    if (!isBrowser()) return null;
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  },
  set(token: string, user: User) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};
