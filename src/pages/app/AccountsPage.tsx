import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  History,
  KeyRound,
  MoreHorizontal,
  PauseCircle,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { formatInteger, type SupportedLocale } from '@shared/format';
import type { PublicUserSummary, UserRole } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { AppSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  SortableTableHead,
  TablePagination,
  useTableSortAndPagination,
} from '@/components/ui/table-controls';
import { useToast } from '@/components/ui/toast';
import { AccountStatusDialog } from '@/features/accounts/AccountStatusDialog';
import { CreateAccountDialog } from '@/features/accounts/CreateAccountDialog';
import { ResetPasswordDialog } from '@/features/accounts/ResetPasswordDialog';
import { WorkspaceResetDialog } from '@/features/accounts/WorkspaceResetDialog';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatLocalDateTime } from '@/lib/date-format';

type RoleFilter = 'all' | UserRole;
type StatusFilter = 'all' | 'active' | 'inactive';

export function AccountsPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user: currentUser } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<PublicUserSummary | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<PublicUserSummary | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  const [workspaceResetOpen, setWorkspaceResetOpen] = useState(false);
  const [workspaceResetError, setWorkspaceResetError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiClient.getUsers(),
    enabled: currentUser?.role === 'superadmin',
  });

  const users = data?.users ?? [];

  const summary = useMemo(() => {
    const active = users.filter((u) => u.aktif).length;
    const activeSuperadmins = users.filter((u) => u.aktif && u.role === 'superadmin').length;
    return {
      total: users.length,
      active,
      inactive: users.length - active,
      activeSuperadmins,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((item) => {
      if (roleFilter !== 'all' && item.role !== roleFilter) return false;
      if (statusFilter === 'active' && !item.aktif) return false;
      if (statusFilter === 'inactive' && item.aktif) return false;
      if (
        q &&
        !item.nama.toLowerCase().includes(q) &&
        !item.username.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const getUserCreatedAt = useCallback((item: PublicUserSummary) => item.dibuat_pada, []);
  const {
    sortOrder,
    setSortOrder,
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedUsers,
  } = useTableSortAndPagination(
    filteredUsers,
    getUserCreatedAt,
    `${searchQuery}|${roleFilter}|${statusFilter}`,
  );

  const mapAccountError = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.code === 'DUPLICATE_USERNAME') return t('accounts.errorDuplicateUsername');
      if (error.code === 'CANNOT_DEACTIVATE_SELF') return t('accounts.errorCannotDeactivateSelf');
      if (error.code === 'LAST_ACTIVE_SUPERADMIN') return t('accounts.errorLastSuperadmin');
      if (error.code === 'SELF_RESET_USE_PROFILE') return t('accounts.errorSelfResetProfile');
      if (error.code === 'STALE_UPDATE_CONFLICT') return t('accounts.errorStaleConflict');
      if (error.code === 'DATA_INTEGRITY_CONFLICT') return t('accounts.errorIntegrityConflict');
      if (error.code === 'USER_NOT_FOUND') return t('accounts.errorNotFound');
      if (error.code === 'FIXTURE_MODE_READONLY') return t('accounts.errorFixtureReadonly');
      if (error.code === 'FORBIDDEN_ORIGIN') return t('login.forbiddenOrigin');
      if (error.status === 503) return t('login.serviceUnavailable');
    }
    return t('accounts.errorGeneric');
  };

  const createMutation = useMutation({
    mutationFn: (payload: {
      nama: string;
      username: string;
      role: UserRole;
      temporaryPassword: string;
    }) => apiClient.createUser(payload),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setCreateOpen(false);
      setCreateError(null);
      toast.success(t('accounts.createSuccess', { username: res.user.username }));
    },
    onError: (err) => {
      setCreateError(mapAccountError(err));
    },
  });

  const statusMutation = useMutation({
    mutationFn: (params: { id: string; aktif: boolean; expectedAktif: boolean }) =>
      apiClient.updateUserStatus(params.id, {
        aktif: params.aktif,
        expectedAktif: params.expectedAktif,
      }),
    onSuccess: async (res, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setStatusTarget(null);
      setStatusError(null);
      toast.success(
        variables.aktif
          ? t('accounts.reactivateSuccess', { username: res.user.username })
          : t('accounts.deactivateSuccess', { username: res.user.username }),
      );
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        await queryClient.invalidateQueries({ queryKey: ['users'] });
      }
      setStatusError(mapAccountError(err));
    },
  });

  const resetMutation = useMutation({
    mutationFn: (params: { id: string; temporaryPassword: string }) =>
      apiClient.resetUserPassword(params.id, {
        temporaryPassword: params.temporaryPassword,
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setResetTarget(null);
      setResetError(null);
      toast.success(t('accounts.resetSuccess', { username: res.user.username }));
    },
    onError: (err) => {
      setResetError(mapAccountError(err));
    },
  });

  const mapWorkspaceResetError = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.code === 'INVALID_PASSWORD') {
        return t('accounts.workspaceReset.errorInvalidPassword');
      }
      if (error.code === 'FORBIDDEN' || error.code === 'FORBIDDEN_ROLE') {
        return t('accounts.workspaceReset.errorForbidden');
      }
      if (error.code === 'INVALID_PAYLOAD') {
        return t('accounts.workspaceReset.errorInvalidPhrase');
      }
      if (error.code === 'FIXTURE_MODE_READONLY') {
        return t('accounts.workspaceReset.errorFixtureReadonly');
      }
      if (error.code === 'FORBIDDEN_ORIGIN') return t('login.forbiddenOrigin');
      if (error.status === 503) return t('login.serviceUnavailable');
    }
    return t('accounts.workspaceReset.errorGeneric');
  };

  const workspaceResetMutation = useMutation({
    mutationFn: (payload: { password: string; confirmationPhrase: string }) =>
      apiClient.executeWorkspaceReset(payload),
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard-live'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['entries'] }),
        queryClient.invalidateQueries({ queryKey: ['entry'] }),
        queryClient.invalidateQueries({ queryKey: ['monthly'] }),
        queryClient.invalidateQueries({ queryKey: ['brands'] }),
        queryClient.invalidateQueries({ queryKey: ['meta'] }),
        queryClient.invalidateQueries({ queryKey: ['glossary'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-reset-preview'] }),
      ]);
      setWorkspaceResetOpen(false);
      setWorkspaceResetError(null);
      toast.success(
        t('accounts.workspaceReset.successMessage', {
          total: formatInteger(res.result.cleared.totalRowsCleared, locale),
          brands: formatInteger(res.result.cleared.brands, locale),
          entries: formatInteger(res.result.cleared.entries, locale),
          entryCosts: formatInteger(res.result.cleared.entryCosts, locale),
          monthly: formatInteger(res.result.cleared.monthly, locale),
        }),
      );
    },
    onError: (err) => {
      setWorkspaceResetError(mapWorkspaceResetError(err));
    },
  });

  const hasActiveFilters =
    searchQuery.trim().length > 0 || roleFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-6 lg:space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 text-xs font-semibold text-on-info-container">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            <span>{t('nav.superadminOnly')}</span>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('pages.accountsTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('pages.accountsSubtitle')}
          </p>
        </div>
        <Button
          onClick={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
          className="w-full sm:w-auto"
        >
          <UserPlus className="h-4 w-4" />
          <span>{t('accounts.createButton')}</span>
        </Button>
      </div>

      {/* 3 Tonal Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-on-info-container/80">
                {t('accounts.summaryTotal')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums">
                {isLoading ? '–' : summary.total}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-success/25 bg-success-container text-on-success-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-success/25 bg-surface/85 text-success">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-on-success-container/80">
                {t('accounts.summaryActive')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums">
                {isLoading ? '–' : summary.active}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/80 bg-surface-container text-foreground shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-border/80 bg-surface text-muted-foreground">
              <UserX className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {t('accounts.summaryInactive')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight text-muted-foreground tabular-nums">
                {isLoading ? '–' : summary.inactive}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Table Card */}
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="border-b border-border/60 p-4 sm:p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('accounts.searchPlaceholder')}
                  aria-label={t('accounts.searchPlaceholder')}
                  className="bg-surface-low pl-9"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <AppSelect
                  value={roleFilter}
                  onChange={(value) => setRoleFilter(value as RoleFilter)}
                  aria-label={t('accounts.filterRoleLabel')}
                  className="w-full sm:w-44"
                  options={[
                    { value: 'all', label: t('accounts.filterRoleAll') },
                    { value: 'superadmin', label: t('devBanner.superadminRole') },
                    { value: 'user', label: t('devBanner.userRole') },
                  ]}
                />

                <AppSelect
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value as StatusFilter)}
                  aria-label={t('accounts.filterStatusLabel')}
                  className="w-full sm:w-44"
                  options={[
                    { value: 'all', label: t('accounts.filterStatusAll') },
                    { value: 'active', label: t('pages.statusActive') },
                    { value: 'inactive', label: t('pages.statusInactive') },
                  ]}
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 px-4 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 px-4 text-center">
              <p className="text-sm text-muted-foreground">{t('pages.accountsEmpty')}</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-5">
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 bg-surface-low py-10 px-4 text-center">
                <p className="text-sm text-muted-foreground">{t('accounts.noFilterMatch')}</p>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setRoleFilter('all');
                      setStatusFilter('all');
                    }}
                  >
                    {t('accounts.resetFilters')}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-surface-low hover:bg-surface-low">
                      <SortableTableHead
                        sortOrder={sortOrder}
                        onSortOrderChange={setSortOrder}
                        className="pl-6"
                      >
                        {t('accounts.colName')}
                      </SortableTableHead>
                      <TableHead>{t('accounts.colUsername')}</TableHead>
                      <TableHead>{t('accounts.colRole')}</TableHead>
                      <TableHead>{t('accounts.colStatus')}</TableHead>
                      <TableHead>{t('accounts.colPasswordStatus')}</TableHead>
                      <TableHead>{t('accounts.colLastLogin')}</TableHead>
                      <TableHead className="w-20 pr-6 text-right">
                        {t('accounts.colActions')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedUsers.map((item) => {
                      const isSelf = currentUser?.id === item.id;
                      const isLastActiveSuperadmin =
                        item.aktif &&
                        item.role === 'superadmin' &&
                        summary.activeSuperadmins <= 1;
                      const disableDeactivate = item.aktif && (isSelf || isLastActiveSuperadmin);

                      return (
                        <TableRow
                          key={item.id}
                          className={
                            item.aktif
                              ? 'transition-colors motion-interactive hover:bg-surface-low/80'
                              : 'opacity-75 transition-colors motion-interactive hover:bg-surface-low/80'
                          }
                        >
                          <TableCell className="pl-6">
                            <div className="flex items-center gap-3">
                              <div
                                className={
                                  item.role === 'superadmin'
                                    ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-info-container text-primary'
                                    : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border/70 bg-surface-container text-muted-foreground'
                                }
                              >
                                {item.role === 'superadmin' ? (
                                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <User className="h-4 w-4" aria-hidden="true" />
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="font-medium text-foreground">{item.nama}</span>
                                {isSelf && (
                                  <span className="inline-flex items-center rounded-full border border-primary/20 bg-info-container px-2 py-0.5 text-[11px] font-medium text-on-info-container">
                                    {t('accounts.currentAccountBadge')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            @{item.username}
                          </TableCell>
                          <TableCell>
                            <span
                              className={
                                item.role === 'superadmin'
                                  ? 'inline-flex items-center rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 text-xs font-medium text-on-info-container'
                                  : 'inline-flex items-center rounded-full border border-primary/15 bg-secondary-container px-2.5 py-0.5 text-xs font-medium text-on-secondary-container'
                              }
                            >
                              {item.role === 'superadmin'
                                ? t('devBanner.superadminRole')
                                : t('devBanner.userRole')}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span
                              className={
                                item.aktif
                                  ? 'inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success-container px-2.5 py-0.5 text-xs font-medium text-on-success-container'
                                  : 'inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-container px-2.5 py-0.5 text-xs font-medium text-muted-foreground'
                              }
                            >
                              {item.aktif ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {item.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell>
                            {item.wajib_ganti_password ? (
                              <span className="inline-flex items-center rounded-full border border-warning/30 bg-warning-container px-2.5 py-0.5 text-xs font-medium text-on-warning-container">
                                {t('accounts.passwordMustChange')}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {t('accounts.passwordNormal')}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                            {formatLocalDateTime(item.login_terakhir, locale)}
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={t('accounts.actionsLabel', { name: item.nama })}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isSelf ? (
                                  <DropdownMenuItem onSelect={() => navigate('/app/profil')}>
                                    <UserCog className="h-4 w-4" />
                                    <span>{t('accounts.ownProfileAction')}</span>
                                  </DropdownMenuItem>
                                ) : (
                                  <>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setResetError(null);
                                        setResetTarget(item);
                                      }}
                                    >
                                      <KeyRound className="h-4 w-4" />
                                      <span>{t('accounts.resetPasswordAction')}</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      disabled={disableDeactivate}
                                      onSelect={() => {
                                        if (disableDeactivate) return;
                                        setStatusError(null);
                                        setStatusTarget(item);
                                      }}
                                      className={
                                        item.aktif && !disableDeactivate
                                          ? 'text-error focus:text-error'
                                          : ''
                                      }
                                    >
                                      <Power className="h-4 w-4" />
                                      <span>
                                        {item.aktif
                                          ? t('accounts.deactivateAction')
                                          : t('accounts.reactivateAction')}
                                      </span>
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards (Zero horizontal overflow at 390x844) */}
              <div className="space-y-3 p-4 md:hidden">
                {paginatedUsers.map((item) => {
                  const isSelf = currentUser?.id === item.id;
                  const isLastActiveSuperadmin =
                    item.aktif &&
                    item.role === 'superadmin' &&
                    summary.activeSuperadmins <= 1;
                  const disableDeactivate = item.aktif && (isSelf || isLastActiveSuperadmin);

                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/80 bg-surface-low p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={
                              item.role === 'superadmin'
                                ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-info-container text-primary'
                                : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border/70 bg-surface-container text-muted-foreground'
                            }
                          >
                            {item.role === 'superadmin' ? (
                              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <User className="h-4 w-4" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground break-words">{item.nama}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              @{item.username}
                            </p>
                          </div>
                        </div>
                        <span
                          className={
                            item.aktif
                              ? 'shrink-0 inline-flex items-center rounded-full border border-success/20 bg-success-container px-2 py-0.5 text-[11px] font-medium text-on-success-container'
                              : 'shrink-0 inline-flex items-center rounded-full border border-border/70 bg-surface-container px-2 py-0.5 text-[11px] font-medium text-muted-foreground'
                          }
                        >
                          {item.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className={
                            item.role === 'superadmin'
                              ? 'inline-flex items-center rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 font-medium text-on-info-container'
                              : 'inline-flex items-center rounded-full border border-primary/15 bg-secondary-container px-2.5 py-0.5 font-medium text-on-secondary-container'
                          }
                        >
                          {item.role === 'superadmin'
                            ? t('devBanner.superadminRole')
                            : t('devBanner.userRole')}
                        </span>
                        {item.wajib_ganti_password && (
                          <span className="inline-flex items-center rounded-full border border-warning/30 bg-warning-container px-2.5 py-0.5 font-medium text-on-warning-container">
                            {t('accounts.passwordMustChange')}
                          </span>
                        )}
                      </div>

                      <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {t('accounts.colLastLogin')}:{' '}
                        {formatLocalDateTime(item.login_terakhir, locale)}
                      </p>

                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                        {isSelf ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => navigate('/app/profil')}
                          >
                            <UserCog className="h-3.5 w-3.5" />
                            <span>{t('accounts.ownProfileAction')}</span>
                          </Button>
                        ) : (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setResetError(null);
                                setResetTarget(item);
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>{t('accounts.resetPasswordAction')}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={disableDeactivate}
                              onClick={() => {
                                if (disableDeactivate) return;
                                setStatusError(null);
                                setStatusTarget(item);
                              }}
                              className={
                                item.aktif && !disableDeactivate
                                  ? 'border-error/30 text-error hover:bg-error-container hover:text-on-error-container'
                                  : ''
                              }
                            >
                              <Power className="h-3.5 w-3.5" />
                              <span>
                                {item.aktif
                                  ? t('accounts.deactivateAction')
                                  : t('accounts.reactivateAction')}
                              </span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                sortOrder={sortOrder}
                onSortOrderChange={setSortOrder}
              />
            </>
          )}

          <div className="border-t border-border/60 bg-surface-low/50 px-5 py-3">
            <p className="text-xs text-muted-foreground">{t('accounts.selfAccountNote')}</p>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone — Superadmin Workspace Data Reset */}
      <section
        aria-labelledby="danger-zone-heading"
        className="mt-8 rounded-lg border border-error/30 bg-error-container/30 p-6"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-error/30 bg-error-container text-error">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2 min-w-0">
              <div>
                <h3
                  id="danger-zone-heading"
                  className="font-display text-lg font-semibold text-foreground"
                >
                  {t('accounts.workspaceReset.dangerZoneTitle')}
                </h3>
                <p className="text-xs font-medium text-error">
                  {t('accounts.workspaceReset.dangerZoneSubtitle')}
                </p>
              </div>
              <p className="max-w-3xl text-sm leading-relaxed text-foreground/90">
                {t('accounts.workspaceReset.dangerZoneDesc')}
              </p>
              <p className="inline-flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                <span>{t('accounts.workspaceReset.dangerZoneRecoveryNote')}</span>
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setWorkspaceResetError(null);
              setWorkspaceResetOpen(true);
            }}
            className="w-full shrink-0 gap-2 sm:w-auto"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t('accounts.workspaceReset.openButton')}</span>
          </Button>
        </div>
      </section>

      <WorkspaceResetDialog
        open={workspaceResetOpen}
        isSubmitting={workspaceResetMutation.isPending}
        serverError={workspaceResetError}
        onOpenChange={(next) => {
          setWorkspaceResetOpen(next);
          if (!next) setWorkspaceResetError(null);
        }}
        onSubmit={(payload) => {
          setWorkspaceResetError(null);
          workspaceResetMutation.mutate(payload);
        }}
      />

      <CreateAccountDialog
        open={createOpen}
        isSubmitting={createMutation.isPending}
        serverError={createError}
        onOpenChange={(next) => {
          setCreateOpen(next);
          if (!next) setCreateError(null);
        }}
        onSubmit={(values) => {
          setCreateError(null);
          createMutation.mutate(values);
        }}
      />

      <ResetPasswordDialog
        targetUser={resetTarget}
        isSubmitting={resetMutation.isPending}
        serverError={resetError}
        onOpenChange={(next) => {
          if (!next) {
            setResetTarget(null);
            setResetError(null);
          }
        }}
        onSubmit={(temporaryPassword) => {
          if (!resetTarget) return;
          setResetError(null);
          resetMutation.mutate({
            id: resetTarget.id,
            temporaryPassword,
          });
        }}
      />

      <AccountStatusDialog
        targetUser={statusTarget}
        isSubmitting={statusMutation.isPending}
        serverError={statusError}
        onOpenChange={(next) => {
          if (!next) {
            setStatusTarget(null);
            setStatusError(null);
          }
        }}
        onConfirm={() => {
          if (!statusTarget || statusMutation.isPending) return;
          setStatusError(null);
          statusMutation.mutate({
            id: statusTarget.id,
            aktif: !statusTarget.aktif,
            expectedAktif: statusTarget.aktif,
          });
        }}
      />
    </div>
  );
}
