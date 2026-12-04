import { useCallback, useEffect, useState } from 'react';
import type { AuthUser } from '../components/AccountView';

export function useAuthSession(onLoggedOut?: () => void) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUnavailable, setAuthUnavailable] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [authError, setAuthError] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('auth_error');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!authError) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('auth_error')) {
        url.searchParams.delete('auth_error');
        const nextUrl = `${url.pathname}${url.search}${url.hash || '#/account'}`;
        window.history.replaceState(null, '', nextUrl);
      }
    } catch {
      // ignore history errors
    }
  }, [authError]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/google?action=session', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!active) return;
        setAuthUnavailable(false);
        setAuthUser(data.authenticated ? data.user : null);
        setAuthConfigured(data.configured !== false);
      })
      .catch(() => {
        if (active) { setAuthUnavailable(true); setAuthError('session_unavailable'); }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/google?action=logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error('Logout failed');
      setAuthError(null);
      setAuthUser(null);
      onLoggedOut?.();
      return true;
    } catch {
      setAuthError('logout_failed');
      return false;
    }
  }, [onLoggedOut]);

  return {
    authUser,
    authLoading,
    authConfigured,
    authUnavailable,
    authError,
    handleLogout,
  };
}
