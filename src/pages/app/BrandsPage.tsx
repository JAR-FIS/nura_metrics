import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { formatPercent, type SupportedLocale } from '@shared/format';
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
import { apiClient } from '@/lib/api';

export function BrandsPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const { data, isLoading } = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const brands = data?.brands ?? [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.brandsTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pages.brandsSubtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('nav.brands')}</CardTitle>
          <CardDescription>{t('pages.phaseNoticeBanner')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : brands.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">{t('pages.brandsEmpty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t('dashboard.tableColBrand')}</TableHead>
                  <TableHead className="text-right">{t('pages.marginLabel')}</TableHead>
                  <TableHead>{t('pages.colStatus')}</TableHead>
                  <TableHead>{t('pages.colUpdatedBy')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((brand) => (
                  <TableRow key={brand.id}>
                    <TableCell className="font-medium text-foreground">{brand.nama}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatPercent(brand.margin, locale, 1)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-positive">
                      {brand.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {brand.diubah_oleh ? `@${brand.diubah_oleh}` : t('common.notAvailable')}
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
