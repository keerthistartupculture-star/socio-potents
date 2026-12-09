'use client';

import { BASE_PATH } from '@/lib/basePath';
import { useCallback, useEffect, useState } from 'react';
import { UserX } from 'lucide-react';

// Fired by pages when the server refuses a request for this tab's data (401/404), which is
// what happens after a different account signs in elsewhere in the same browser.
export const ACCOUNT_CHECK_EVENT = 'pathai:account-check';

export function requestAccountCheck() {
  window.dispatchEvent(new Event(ACCOUNT_CHECK_EVENT));
}

/**
 * Wraps a page that shows one account's private data (an attempt, a report, the dashboard).
 * Sign-in cookies are shared by every tab of a browser, so after switching profiles an older
 * tab would keep showing the previous account's answers. Whenever this tab regains focus, or
 * another tab signs in/out, the current session is compared with the account the page was
 * rendered for; on a mismatch the content is removed and the user is asked to reopen it.
 */
export function AccountGuard({ ownerId, children }: { ownerId: string; children: React.ReactNode }) {
  const [state, setState] = useState<'ok' | 'switched' | 'signed-out'>('ok');

  const check = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_PATH}/api/auth/session`, { cache: 'no-store' });
      if (!res.ok) return; // server hiccup: keep the page; API calls are still owner-checked
      const data = (await res.json().catch(() => ({}))) as { user?: { id?: string } };
      const currentId = data?.user?.id;
      if (!currentId) setState('signed-out');
      else if (currentId !== ownerId) setState('switched');
    } catch {
      // Offline: nothing to compare against. The server still refuses other accounts' data.
    }
  }, [ownerId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    // next-auth announces sign-in/out to other tabs through this localStorage key.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === 'nextauth.message') void check();
    };
    const onCheck = () => void check();
    window.addEventListener('focus', onCheck);
    window.addEventListener('pageshow', onCheck); // back/forward cache restores
    window.addEventListener('storage', onStorage);
    window.addEventListener(ACCOUNT_CHECK_EVENT, onCheck);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onCheck);
      window.removeEventListener('pageshow', onCheck);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(ACCOUNT_CHECK_EVENT, onCheck);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check]);

  if (state === 'ok') return <>{children}</>;

  // Full page loads (not client navigation) so nothing from the previous account stays in memory.
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center" role="alert">
      <UserX className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">
        {state === 'switched' ? 'A different account is now signed in' : 'You have been signed out'}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {state === 'switched'
          ? 'This tab belonged to the account that was signed in before, so we have closed it to keep each person’s answers and reports private. Please reopen your test from your dashboard.'
          : 'To keep your answers private, this tab has been closed. Sign in again to reopen your test — every answer you sent is saved.'}
      </p>
      <a
        href={`${BASE_PATH}${state === 'switched' ? '/dashboard' : '/login'}`}
        className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {state === 'switched' ? 'Go to my dashboard' : 'Sign in'}
      </a>
    </div>
  );
}
