import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NuraLogo } from '@/components/brand/NuraLogo';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

export function PublicLayout() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md">
            <NuraLogo />
          </Link>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-6">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {t('nav.landing')}
            </NavLink>
            <NavLink
              to="/ensiklopedia"
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {t('nav.encyclopedia')}
            </NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <Button asChild size="sm" className="h-9 px-3.5">
              <Link to={isAuthenticated ? '/app' : '/masuk'}>
                {isAuthenticated ? t('common.openApp') : t('common.signIn')}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <span>{t('brand.name')}</span>
              <span className="text-muted-foreground font-normal" aria-hidden="true">·</span>
              <span className="text-muted-foreground font-normal">{t('brand.description')}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('brand.developer')} ·{' '}
              <a
                href="mailto:nura.digital10@gmail.com"
                className="underline decoration-border underline-offset-2 hover:text-foreground"
              >
                {t('brand.developerEmail')}
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
            <Link to="/ensiklopedia" className="hover:text-foreground transition-colors whitespace-nowrap">
              {t('nav.encyclopedia')}
            </Link>
            <Link to="/masuk" className="hover:text-foreground transition-colors whitespace-nowrap">
              {t('nav.login')}
            </Link>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {t('common.currencyLabel')} · {t('common.timezoneLabel')}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
