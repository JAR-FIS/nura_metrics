import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  MoreHorizontal,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { SupportedLocale } from '@shared/format';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AccountStatusDialog } from '@/features/accounts/AccountStatusDialog';
import { CreateAccountDialog } from '@/features/accounts/CreateAccountDialog';
import { ResetPasswordDialog } from '@/features/accounts/ResetPasswordDialog';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError, apiClient } from '@/lib/api';
import { formatJakartaDateTime } from '@/lib/date-format';

type RoleFilter = 'all' | UserRole;
type StatusFilter = 'all' | 'active' | 'inactive';

interface NoticeState {
  tone: 'success' | 'error';
  message: string;
}

export function AccountsPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<PublicUserSummary | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<PublicUserSummary | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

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
      setNotice({
        tone: 'success',
        message: t('accounts.createSuccess', { username: res.user.username }),
      });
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
      setNotice({
        tone: 'success',
        message: variables.aktif
          ? t('accounts.reactivateSuccess', { username: res.user.username })
          : t('accounts.deactivateSuccess', { username: res.user.username }),
      });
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
      setNotice({
        tone: 'success',
        message: t('accounts.resetSuccess', { username: res.user.username }),
      });
    },
    onError: (err) => {
      setResetError(mapAccountError(err));
    },
  });

  const hasActiveFilters =
    searchQuery.trim().length > 0 || roleFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" />
            <span>{t('nav.superadminOnly')}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {t('pages.accountsTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('pages.accountsSubtitle')}</p>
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

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={
            notice.tone === 'success'
              ? 'flex items-start justify-between gap-3 rounded-lg border border-positive/30 bg-positive-muted px-4 py-3 text-sm text-positive'
              : 'flex items-start justify-between gap-3 rounded-lg border border-negative/30 bg-negative-muted px-4 py-3 text-sm text-negative'
          }
        >
          <div className="flex items-start gap-2.5">
            {notice.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={t('common.close')}
            className="rounded p-0.5 opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              {t('accounts.summaryTotal')}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {isLoading ? '–' : summary.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              {t('accounts.summaryActive')}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-positive tabular-nums">
              {isLoading ? '–' : summary.active}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              {t('accounts.summaryInactive')}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-muted-foreground tabular-nums">
              {isLoading ? '–' : summary.inactive}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('accounts.searchPlaceholder')}
                aria-label={t('accounts.searchPlaceholder')}
                className="pl-9"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                value={roleFilter}
                onValueChange={(value) => setRoleFilter(value as RoleFilter)}
              >
                <SelectTrigger className="w-full sm:w-40" aria-label={t('accounts.filterRoleLabel')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('accounts.filterRoleAll')}</SelectItem>
                  <SelectItem value="superadmin">{t('devBanner.superadminRole')}</SelectItem>
                  <SelectItem value="user">{t('devBanner.userRole')}</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(value) => setStatusFilter(value as StatusFilter)}
              >
                <SelectTrigger
                  className="w-full sm:w-40"
                  aria-label={t('accounts.filterStatusLabel')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('accounts.filterStatusAll')}</SelectItem>
                  <SelectItem value="active">{t('pages.statusActive')}</SelectItem>
                  <SelectItem value="inactive">{t('pages.statusInactive')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <AlertCircle className="h-8 w-8 text-negative" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">{t('common.errorTitle')}</p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm text-muted-foreground">{t('pages.accountsEmpty')}</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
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
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t('accounts.colName')}</TableHead>
                    <TableHead>{t('accounts.colUsername')}</TableHead>
                    <TableHead>{t('accounts.colRole')}</TableHead>
                    <TableHead>{t('accounts.colStatus')}</TableHead>
                    <TableHead>{t('accounts.colPasswordStatus')}</TableHead>
                    <TableHead>{t('accounts.colLastLogin')}</TableHead>
                    <TableHead className="w-16 text-right">{t('accounts.colActions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((item) => {
                    const isSelf = currentUser?.id === item.id;
                    const isLastActiveSuperadmin =
                      item.aktif &&
                      item.role === 'superadmin' &&
                      summary.activeSuperadmins <= 1;
                    const disableDeactivate = item.aktif && (isSelf || isLastActiveSuperadmin);

                    return (
                      <TableRow key={item.id} className={item.aktif ? '' : 'opacity-75'}>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">{item.nama}</span>
                            {isSelf && (
                              <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {t('accounts.currentAccountBadge')}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          @{item.username}
                        </TableCell>
                        <TableCell>
                          <span
                            className={
                              item.role === 'superadmin'
                                ? 'inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary'
                                : 'inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-foreground'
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
                                ? 'inline-flex items-center rounded-full bg-positive-muted px-2.5 py-0.5 text-xs font-medium text-positive'
                                : 'inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground'
                            }
                          >
                            {item.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                          </span>
                        </TableCell>
                        <TableCell>
                          {item.wajib_ganti_password ? (
                            <span className="inline-flex items-center rounded-full bg-warning-muted px-2.5 py-0.5 text-xs font-medium text-warning">
                              {t('accounts.passwordMustChange')}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {t('accounts.passwordNormal')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {formatJakartaDateTime(item.login_terakhir, locale)}
                        </TableCell>
                        <TableCell className="text-right">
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
                                        ? 'text-negative focus:text-negative'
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
          )}

          <p className="text-xs text-muted-foreground">{t('accounts.selfAccountNote')}</p>
        </CardContent>
      </Card>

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
