import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/features/auth/AuthContext';
import { apiClient } from '@/lib/api';

export function AccountsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiClient.getUsers(),
    enabled: user?.role === 'superadmin',
  });

  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" />
          <span>{t('nav.superadminOnly')}</span>
        </div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.accountsTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pages.accountsSubtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('nav.accounts')}</CardTitle>
          <CardDescription>{t('pages.phaseNoticeBanner')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : users.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">{t('pages.accountsEmpty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t('pages.colName')}</TableHead>
                  <TableHead>{t('pages.colUsername')}</TableHead>
                  <TableHead>{t('pages.colRole')}</TableHead>
                  <TableHead>{t('pages.colStatus')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-foreground">{item.nama}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">@{item.username}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {item.role === 'superadmin'
                        ? t('devBanner.superadminRole')
                        : t('devBanner.userRole')}
                    </TableCell>
                    <TableCell
                      className={
                        item.aktif
                          ? 'text-xs font-medium text-positive'
                          : 'text-xs font-medium text-muted-foreground'
                      }
                    >
                      {item.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
