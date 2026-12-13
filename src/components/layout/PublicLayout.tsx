import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NuraLogo } from '@/components/brand/NuraLogo';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

export function PublicLayout() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('nav.openMenu')}
              className="h-9 w-9 shrink-0 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Link
              to="/"
              className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <NuraLogo />
            </Link>
          </div>

          <nav aria-label="Public navigation" className="hidden lg:flex items-center gap-1.5">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-info-container text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.landing')}
            </NavLink>
            <NavLink
              to="/ensiklopedia"
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-info-container text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.encyclopedia')}
            </NavLink>
            <NavLink
              to="/faq"
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-120 ease-out whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-info-container text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.faq')}
            </NavLink>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeSwitcher />
            </div>
            <Button asChild size="sm" className="h-9 px-3.5 sm:px-4 whitespace-nowrap">
              <Link to={isAuthenticated ? '/app' : '/masuk'}>
                {isAuthenticated ? t('common.openApp') : t('common.signIn')}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="border-b border-border px-5 py-4 text-left">
            <SheetTitle>
              <NuraLogo />
            </SheetTitle>
            <SheetDescription>{t('brand.description')}</SheetDescription>
          </SheetHeader>
          <nav aria-label="Mobile public navigation" className="flex flex-col gap-1.5 p-4">
            <NavLink
              to="/"
              end
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'rounded-DEFAULT px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-info-container text-primary font-semibold border border-primary/15'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.landing')}
            </NavLink>
            <NavLink
              to="/ensiklopedia"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'rounded-DEFAULT px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-info-container text-primary font-semibold border border-primary/15'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.encyclopedia')}
            </NavLink>
            <NavLink
              to="/faq"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'rounded-DEFAULT px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-info-container text-primary font-semibold border border-primary/15'
                    : 'text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )
              }
            >
              {t('nav.faq')}
            </NavLink>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-border/70 bg-surface-low px-3 py-2.5 sm:hidden">
              <LanguageSwitcher />
              <ThemeSwitcher />
            </div>
            <div className="pt-2">
              <Button asChild className="w-full" onClick={() => setMobileMenuOpen(false)}>
                <Link to={isAuthenticated ? '/app' : '/masuk'}>
                  {isAuthenticated ? t('common.openApp') : t('common.signIn')}
                </Link>
              </Button>
            </div>
          </nav>
        </SheetContent>
      </Sheet>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border/80 bg-surface">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-5 px-6 py-8 sm:px-10 md:flex-row md:items-center md:justify-between lg:px-12">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <NuraLogo size="sm" />
              <span className="text-muted-foreground" aria-hidden="true">·</span>
              <span className="text-sm text-muted-foreground">{t('brand.description')}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('brand.developer')} ·{' '}
              <a
                href="mailto:nura.digital10@gmail.com"
                className="font-mono text-foreground/90 underline decoration-border underline-offset-2 hover:text-primary"
              >
                {t('brand.developerEmail')}
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link
              to="/ensiklopedia"
              className="hover:text-primary transition-colors whitespace-nowrap"
            >
              {t('nav.encyclopedia')}
            </Link>
            <Link
              to="/faq"
              className="hover:text-primary transition-colors whitespace-nowrap"
            >
              {t('nav.faq')}
            </Link>
            <Link
              to="/masuk"
              className="hover:text-primary transition-colors whitespace-nowrap"
            >
              {t('nav.login')}
            </Link>
            <span className="inline-flex items-center rounded-full border border-border bg-surface-low px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
              {t('common.currencyLabel')}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
