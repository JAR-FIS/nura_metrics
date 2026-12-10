import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { apiClient } from '@/lib/api';

interface EncyclopediaViewProps {
  mode: 'public' | 'internal';
}

export function EncyclopediaView({ mode }: EncyclopediaViewProps) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language === 'en';
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['glossary', mode],
    queryFn: () => (mode === 'public' ? apiClient.getPublicGlossary() : apiClient.getInternalGlossary()),
  });

  const localizedItems = useMemo(() => {
    const items = data?.items ?? [];
    return items.map((item) => ({
      id: item.id,
      slug: item.slug,
      istilah: (isEnglish && item.istilah_en) || item.istilah,
      ringkasan: (isEnglish && item.ringkasan_en) || item.ringkasan,
      definisi: (isEnglish && item.definisi_en) || item.definisi,
      rumus: (isEnglish && item.rumus_en) || item.rumus,
      contoh: (isEnglish && item.contoh_en) || item.contoh,
      cara_membaca: (isEnglish && item.cara_membaca_en) || item.cara_membaca,
    }));
  }, [data?.items, isEnglish]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return localizedItems;
    return localizedItems.filter(
      (item) =>
        item.istilah.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.definisi.toLowerCase().includes(q) ||
        item.rumus.toLowerCase().includes(q),
    );
  }, [localizedItems, search]);

  return (
    <div className={mode === 'public' ? 'mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8' : 'space-y-6'}>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">{t('nav.encyclopedia')}</p>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{t('pages.encyclopediaTitle')}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{t('pages.encyclopediaSubtitle')}</p>
      </div>

      <div className="mt-6 max-w-md relative">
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

      <div className="mt-6">
        {isLoading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n}>
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-8 w-52" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {isError && (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground flex items-center justify-between gap-4">
              <span>{t('common.errorDescription')}</span>
              <button
                type="button"
                onClick={() => void refetch()}
                className="text-sm font-medium text-primary hover:underline cursor-pointer"
              >
                {t('common.retry')}
              </button>
            </CardContent>
          </Card>
        )}

        {!isLoading && !isError && filteredItems.length === 0 && (
          <Card>
            <CardContent className="flex items-start gap-3 p-6 text-sm text-muted-foreground">
              <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('pages.encyclopediaEmpty')}</span>
            </CardContent>
          </Card>
        )}

        {!isLoading && !isError && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredItems.map((item) => (
              <Card key={item.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <CardTitle>{item.istilah}</CardTitle>
                    <span className="text-xs font-mono text-muted-foreground">{item.slug}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{item.ringkasan}</p>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="leading-relaxed text-foreground/90">{item.definisi}</p>

                  <div className="rounded-md border border-border bg-secondary/50 px-3 py-2">
                    <span className="text-xs text-muted-foreground">{t('pages.encyclopediaFormulaLabel')}: </span>
                    <code className="font-mono text-xs font-semibold text-primary">{item.rumus}</code>
                  </div>

                  {item.contoh && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-foreground">{t('pages.encyclopediaExampleLabel')}:</strong> {item.contoh}
                    </p>
                  )}

                  {item.cara_membaca && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-foreground">{t('pages.encyclopediaReadingLabel')}:</strong>{' '}
                      {item.cara_membaca}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PublicEncyclopediaPage() {
  return <EncyclopediaView mode="public" />;
}
