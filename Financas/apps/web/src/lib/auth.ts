import { createAuthClient } from 'better-auth/react';

/** Cliente do Better Auth. Passa pelo proxy do Vite (/api → API). */
export const authClient = createAuthClient({
  baseURL: `${window.location.origin}/api/auth`,
});
