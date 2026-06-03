import { useEffect } from 'react';
import { useRouter, useRootNavigationState } from 'expo-router';
import { useAuth } from './auth';

type Role = 'admin' | 'vendor' | 'delivery' | 'customer';

export interface GuardOptions {
  // Allowed roles. If undefined, any logged-in user is allowed.
  roles?: Role[];
  // Redirect to this path if not authenticated. Default: /auth/login
  redirectIfUnauth?: string;
  // Redirect to this path if authenticated but role mismatch. Default: /
  redirectIfWrongRole?: string;
}

/**
 * Centralized auth guard that waits for both the auth state AND the root
 * navigation to be ready before performing any redirects. This prevents
 * the "Attempted to navigate before mounting the Root Layout component" error.
 *
 * Returns: { ready: boolean }  — true once auth + navigation are both initialized
 * and the user (if any) has been validated against the role requirements.
 */
export function useAuthGuard(opts: GuardOptions = {}) {
  const router = useRouter();
  const navState = useRootNavigationState();
  const { user, ready } = useAuth();

  const navReady = !!navState?.key;
  const authReady = !!ready;
  const allReady = navReady && authReady;

  useEffect(() => {
    if (!allReady) return;
    if (!user) {
      router.replace((opts.redirectIfUnauth || '/auth/login') as any);
      return;
    }
    if (opts.roles && opts.roles.length > 0) {
      const allowed = opts.roles.includes(user.role as Role);
      if (!allowed) {
        router.replace((opts.redirectIfWrongRole || '/') as any);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, allReady]);

  return { ready: allReady, user };
}
