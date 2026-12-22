'use client';

import { useTransition } from 'react';
import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { logoutAction } from '@/app/[locale]/login/actions';
import { clearNativeData } from '@/lib/native';

export function LogoutButton() {
  const tn = useTranslations('Nav');
  const [pending, startTransition] = useTransition();

  return (
    <button
      onClick={() =>
        startTransition(async () => {
          await clearNativeData();
          await logoutAction();
        })
      }
      disabled={pending}
      className="inline-flex items-center justify-center gap-2 min-h-12 min-w-12 text-base font-semibold text-muted hover:text-foreground transition-colors px-3 sm:px-4 py-2 rounded-pill hover:bg-surface disabled:opacity-50"
      aria-label={tn('logout')}
      title={tn('logout')}
    >
      <LogOut className="w-5 h-5 sm:hidden" strokeWidth={2.25} aria-hidden />
      <span className="hidden sm:inline">{tn('logout')}</span>
    </button>
  );
}
