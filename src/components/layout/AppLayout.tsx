import { useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Tag,
  UserCircle,
  Users,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NuraLogo } from '@/components/brand/NuraLogo';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

const SIDEBAR_STORAGE_KEY = 'nura-metrics-sidebar-collapsed';

function readSidebarPreference(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

interface NavItemConfig {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  superadminOnly?: boolean;
}

const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  { to: '/app', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/entri', labelKey: 'nav.entries', icon: FileSpreadsheet },
  { to: '/app/rekap', labelKey: 'nav.monthlyRecap', icon: CalendarRange },
  { to: '/app/brand', labelKey: 'nav.brands', icon: Tag },
  { to: '/app/ensiklopedia', labelKey: 'nav.encyclopedia', icon: BookOpen },
  { to: '/app/akun', labelKey: 'nav.accounts', icon: Users, superadminOnly: true },
];

function useRoutePageTitle(): string {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  if (pathname === '/app') return t('nav.dashboard');
  if (pathname === '/app/entri/baru') return t('nav.newEntry');
  if (pathname.startsWith('/app/entri/')) return t('nav.entryDetail');
  if (pathname === '/app/entri') return t('nav.entries');
  if (pathname === '/app/rekap') return t('nav.monthlyRecap');
  if (pathname === '/app/brand') return t('nav.brands');
  if (pathname === '/app/ensiklopedia') return t('nav.encyclopedia');
  if (pathname === '/app/profil') return t('nav.profile');
  if (pathname === '/app/akun') return t('nav.accounts');
  return t('brand.name');
}

export function AppLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isDevelopmentPreview, switchDevPreviewRole, signOut } = useAuth();
  const pageTitle = useRoutePageTitle();

  const [collapsed, setCollapsed] = useState<boolean>(readSidebarPreference);
  const [mobileOpen, setMobileOpen] = useState(false);

  const mustChangePassword = Boolean(user?.wajib_ganti_password);

  const visibleNavItems = mustChangePassword
    ? []
    : PRIMARY_NAV_ITEMS.filter(
        (item) => !item.superadminOnly || user?.role === 'superadmin',
      );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/masuk', { replace: true });
  };

  const renderNavLinks = (isCollapsed: boolean, onSelect?: () => void) => (
    <nav aria-label="Application navigation" className="flex flex-1 flex-col gap-1 px-2.5 py-3">
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onSelect}
            title={isCollapsed ? t(item.labelKey) : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap',
                isCollapsed && 'justify-center px-0',
                isActive
                  ? 'bg-accent text-accent-foreground font-semibold'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Collapsible Desktop Sidebar (~240px expanded, 68px collapsed) */}
      <aside
        aria-label="Sidebar"
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border bg-card transition-[width] duration-150',
          collapsed ? 'w-[68px]' : 'w-[240px]',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-border px-3',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link to="/app" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <NuraLogo compact={collapsed} />
          </Link>
          {!collapsed && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleCollapsed}
              aria-label={t('nav.collapseSidebar')}
              className="h-8 w-8 text-muted-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleCollapsed}
              aria-label={t('nav.expandSidebar')}
              className="h-8 w-8 text-muted-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {renderNavLinks(collapsed)}

        <div className="mt-auto border-t border-border p-2.5 space-y-1">
          <NavLink
            to="/app/profil"
            title={collapsed ? t('nav.profile') : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-accent text-accent-foreground font-semibold'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )
            }
          >
            <UserCircle className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{t('nav.profile')}</span>}
          </NavLink>

          <button
            type="button"
            onClick={handleSignOut}
            title={collapsed ? t('common.signOut') : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer whitespace-nowrap',
              collapsed && 'justify-center px-0',
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{t('common.signOut')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="border-b border-border px-4 py-4 text-left">
            <SheetTitle>
              <NuraLogo />
            </SheetTitle>
            <SheetDescription>{t('brand.description')}</SheetDescription>
          </SheetHeader>
          {renderNavLinks(false, () => setMobileOpen(false))}
          <Separator />
          <div className="p-3 space-y-1">
            <Link
              to="/app/profil"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <UserCircle className="h-4 w-4" />
              <span>{t('nav.profile')}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void handleSignOut();
              }}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('common.signOut')}</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Application Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label={t('nav.openMenu')}
              className="h-9 w-9 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <ThemeSwitcher />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 gap-2 px-2.5 sm:px-3"
                  aria-label={t('nav.profile')}
                >
                  <UserCircle className="h-4 w-4 text-primary" />
                  <span className="hidden max-w-[130px] truncate text-xs font-medium sm:inline">
                    {user?.nama}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">{user?.nama}</span>
                    <span className="text-xs text-muted-foreground">
                      @{user?.username} · {user?.role === 'superadmin' ? t('devBanner.superadminRole') : t('devBanner.userRole')}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {isDevelopmentPreview && (
                  <>
                    <DropdownMenuLabel className="text-[11px] font-medium text-warning">
                      {t('devBanner.roleSwitchLabel')}
                    </DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => void switchDevPreviewRole('superadmin')}>
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      <span>
                        {t('devBanner.superadminRole')}
                        {user?.role === 'superadmin' ? ' ✓' : ''}
                      </span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void switchDevPreviewRole('user')}>
                      <UserCircle className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {t('devBanner.userRole')}
                        {user?.role === 'user' ? ' ✓' : ''}
                      </span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}

                <DropdownMenuItem onClick={() => navigate('/app/profil')}>
                  <UserCircle className="h-4 w-4" />
                  <span>{t('nav.profile')}</span>
                </DropdownMenuItem>
                {!mustChangePassword && user?.role === 'superadmin' && (
                  <DropdownMenuItem onClick={() => navigate('/app/akun')}>
                    <Users className="h-4 w-4" />
                    <span>{t('nav.accounts')}</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleSignOut()}>
                  <LogOut className="h-4 w-4" />
                  <span>{t('common.signOut')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Explicit Development Fixture Banner (Never shown in Production) */}
        {isDevelopmentPreview && (
          <div
            role="status"
            className="border-b border-warning/30 bg-warning-surface px-4 py-2.5 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2 sm:items-center">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warning sm:mt-0" aria-hidden="true" />
                <p className="text-muted-foreground">
                  <strong className="font-semibold text-warning">{t('devBanner.title')}:</strong>{' '}
                  {t('devBanner.description')}
                </p>
              </div>
              <span className="text-muted-foreground whitespace-nowrap">
                {t('common.currencyLabel')} · {t('common.timezoneLabel')}
              </span>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
