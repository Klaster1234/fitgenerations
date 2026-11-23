import { getTranslations } from 'next-intl/server';
import { AuthHeader } from '@/components/auth-header';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('Errors');

  return (
    <>
      <AuthHeader />
      <main className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="text-center">
          <p className="text-7xl font-bold text-brand-darker dark:text-brand">404</p>
          <h1 className="mt-4 text-2xl font-semibold">{t('notFound')}</h1>
          <p className="mt-3 text-base text-muted text-pretty max-w-md mx-auto">{t('notFoundBody')}</p>
          <Link
            href="/"
            className="mt-8 inline-flex items-center min-h-12 px-6 py-3 rounded-full bg-emerald-500 text-emerald-950 font-bold hover:bg-emerald-400 transition-colors"
          >
            {t('notFoundBack')}
          </Link>
        </div>
      </main>
    </>
  );
}
