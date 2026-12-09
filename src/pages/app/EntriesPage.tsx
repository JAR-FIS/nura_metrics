import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RecentEntriesTable } from '@/components/dashboard/RecentEntriesTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { apiClient } from '@/lib/api';

export function EntriesPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-preview', 'all', 'last-3-months', true],
    queryFn: () =>
      apiClient.getDashboardPreview({
        brand: 'all',
        period: 'last-3-months',
        compare: true,
      }),
  });

  const filtered = useMemo(() => {
    const items = data?.recentEntries ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.nama.toLowerCase().includes(q) ||
        item.brandNama.toLowerCase().includes(q) ||
        item.tujuan.join(' ').toLowerCase().includes(q),
    );
  }, [data?.recentEntries, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.entriesTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('pages.entriesSubtitle')}</p>
        </div>
        <Button asChild size="sm" className="self-start sm:self-auto">
          <Link to="/app/entri/baru">
            <Plus className="h-4 w-4" />
            <span>{t('nav.newEntry')}</span>
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t('dashboard.sectionRecentEntries')}</CardTitle>
            <CardDescription>{t('pages.phaseNoticeBanner')}</CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('common.searchPlaceholder')}
              aria-label={t('common.searchPlaceholder')}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <RecentEntriesTable entries={filtered} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
