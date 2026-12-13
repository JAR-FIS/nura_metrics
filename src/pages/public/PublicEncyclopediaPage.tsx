import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  CalendarPlus,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type { GlossaryLiveExamples } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FadeIn } from '@/components/ui/FadeIn';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

type TopicKey = 'all' | 'profit' | 'efficiency' | 'concepts';

const PROFIT_SLUGS = new Set([
  'surplus-defisit-kotor',
  'laba-setelah-hpp',
  'roi',
  'margin-hpp',
  'snapshot-margin',
]);

const EFFICIENCY_SLUGS = new Set([
  'roas',
  'roas-gabungan',
  'break-even-roas',
  'roas-vs-roi',
  'mer',
  'cpa',
  'aov',
]);

function classifyTopic(slug: string): Exclude<TopicKey, 'all'> {
  if (PROFIT_SLUGS.has(slug)) return 'profit';
  if (EFFICIENCY_SLUGS.has(slug)) return 'efficiency';
  return 'concepts';
}

interface EncyclopediaViewProps {
  mode: 'public' | 'internal';
}

export function EncyclopediaView({ mode }: EncyclopediaViewProps) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';

  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<TopicKey>('all');

  const publicQuery = useQuery({
    queryKey: ['glossary', 'public'],
    queryFn: () => apiClient.getPublicGlossary(),
    enabled: mode === 'public',
  });

  const internalQuery = useQuery({
    queryKey: ['glossary', 'internal'],
    queryFn: () => apiClient.getInternalGlossary(),
    enabled: mode === 'internal',
  });

  const activeQuery = mode === 'public' ? publicQuery : internalQuery;
  const rawItems = activeQuery.data?.items ?? [];
  const liveExamples: GlossaryLiveExamples | null =
    mode === 'internal' ? (internalQuery.data?.liveExamples ?? null) : null;

  const localizedItems = useMemo(
    () =>
      rawItems.map((item) => ({
        id: item.id,
        slug: item.slug,
        topic: classifyTopic(item.slug),
        istilah: (isEnglish && item.istilah_en) || item.istilah,
        ringkasan: (isEnglish && item.ringkasan_en) || item.ringkasan,
        definisi: (isEnglish && item.definisi_en) || item.definisi,
        rumus: (isEnglish && item.rumus_en) || item.rumus,
        contoh: (isEnglish && item.contoh_en) || item.contoh,
        cara_membaca: (isEnglish && item.cara_membaca_en) || item.cara_membaca,
      })),
    [rawItems, isEnglish],
  );

  // Scroll smoothly to hash anchor (e.g. /ensiklopedia#roas-gabungan) once items render
  useEffect(() => {
    if (!location.hash || activeQuery.isLoading) return;
    const targetId = location.hash.replace(/^#/, '');
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, activeQuery.isLoading, localizedItems.length]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localizedItems.filter((item) => {
      if (topic !== 'all' && item.topic !== topic) return false;
      if (!q) return true;
      return (
        item.istilah.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.definisi.toLowerCase().includes(q) ||
        item.rumus.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [localizedItems, search, topic]);

  const topicChips: Array<{ id: TopicKey; label: string }> = [
    { id: 'all', label: t('pages.encyclopediaTopicAll') },
    { id: 'profit', label: t('pages.encyclopediaTopicProfit') },
    { id: 'efficiency', label: t('pages.encyclopediaTopicEfficiency') },
    { id: 'concepts', label: t('pages.encyclopediaTopicConcepts') },
  ];

  const hasFilters = search.trim().length > 0 || topic !== 'all';

  return (
    <div
      className={
        mode === 'public'
          ? 'mx-auto max-w-[1120px] px-4 py-10 sm:px-6 sm:py-12 lg:px-10 space-y-6'
          : 'space-y-6'
      }
    >
      {/* Header */}
      <FadeIn>
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-info-container px-3 py-0.5 text-xs font-semibold text-on-info-container">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{t('nav.encyclopedia')}</span>
          </span>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t('pages.encyclopediaTitle')}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t('pages.encyclopediaSubtitle')}
          </p>
        </div>
      </FadeIn>

      {/* ENC-03: In-App Live "Example from Your Data" Panel (strictly real data, never fixtures) */}
      {mode === 'internal' && !activeQuery.isLoading && !activeQuery.isError && (
        <Card className="border-primary/20 bg-info-container/40">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-DEFAULT border border-primary/20 bg-info-container text-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle className="text-base">{t('pages.encyclopediaLiveTitle')}</CardTitle>
                <CardDescription className="text-xs">
                  {t('pages.encyclopediaLiveSubtitle')}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!liveExamples ? (
              <div className="flex flex-col gap-3 rounded-DEFAULT border border-dashed border-primary/25 bg-surface/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('pages.encyclopediaLiveEmpty')}
                </p>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/app/rekap">
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span>{t('nav.monthlyRecap')}</span>
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/app/entri/baru">
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t('nav.newEntry')}</span>
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {liveExamples.latestMonthly && (
                  <div className="rounded-md border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                          {t('pages.encyclopediaLiveMonthlyHeading')}
                        </p>
                        <p className="font-display text-sm font-bold text-foreground">
                          {liveExamples.latestMonthly.brandNama} ·{' '}
                          <span className="font-mono">{liveExamples.latestMonthly.bulan}</span>
                        </p>
                      </div>
                      <Link
                        to={`/app/rekap?brand=${encodeURIComponent(liveExamples.latestMonthly.brandId)}&month=${liveExamples.latestMonthly.bulan}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <span>{t('nav.monthlyRecap')}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                      <div>
                        <p className="text-muted-foreground">Revenue</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatIDR(liveExamples.latestMonthly.revenue, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">ROAS / BE</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatRatio(liveExamples.latestMonthly.roasGabungan, locale)} /{' '}
                          {formatRatio(liveExamples.latestMonthly.beRoasGabungan, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">MER / ROI</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatRatio(liveExamples.latestMonthly.mer, locale)} ·{' '}
                          {formatPercent(liveExamples.latestMonthly.roi, locale, 1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">LH</p>
                        <p
                          className={cn(
                            'font-semibold tabular-nums',
                            liveExamples.latestMonthly.lh < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(liveExamples.latestMonthly.lh, locale)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {liveExamples.latestEntry && (
                  <div className="rounded-md border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                          {t('pages.encyclopediaLiveEntryHeading')}
                        </p>
                        <p className="truncate font-display text-sm font-bold text-foreground">
                          {liveExamples.latestEntry.nama}
                        </p>
                      </div>
                      <Link
                        to={`/app/entri/${liveExamples.latestEntry.id}`}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <span>{t('common.viewDetail')}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                      <div>
                        <p className="text-muted-foreground">Revenue</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatIDR(liveExamples.latestEntry.revenue, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">ROAS / BE</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatRatio(liveExamples.latestEntry.roas, locale)} /{' '}
                          {formatRatio(liveExamples.latestEntry.beRoas, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">CPA / AOV</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatIDR(liveExamples.latestEntry.cpa, locale)} ·{' '}
                          {formatIDR(liveExamples.latestEntry.aov, locale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">LH</p>
                        <p
                          className={cn(
                            'font-semibold tabular-nums',
                            liveExamples.latestEntry.lh < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(liveExamples.latestEntry.lh, locale)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Search + Topic Filter Chips */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('pages.encyclopediaSearchPlaceholder')}
            aria-label={t('pages.encyclopediaSearchPlaceholder')}
            className="pl-9 bg-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Topic filters">
          {topicChips.map((chip) => {
            const active = topic === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTopic(chip.id)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-120 cursor-pointer',
                  active
                    ? 'border-primary/20 bg-info-container text-primary font-semibold'
                    : 'border-border bg-surface text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div>
        {activeQuery.isLoading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n}>
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-12 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeQuery.isError && (
          <Card>
            <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
                <span className="text-muted-foreground">{t('common.errorDescription')}</span>
              </div>
              <Button variant="outline" size="sm" onClick={() => void activeQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </CardContent>
          </Card>
        )}

        {!activeQuery.isLoading && !activeQuery.isError && rawItems.length === 0 && (
          <Card>
            <CardContent className="flex items-start gap-3 p-6 text-sm text-muted-foreground">
              <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('pages.encyclopediaEmpty')}</span>
            </CardContent>
          </Card>
        )}

        {!activeQuery.isLoading && !activeQuery.isError && rawItems.length > 0 && filteredItems.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm text-muted-foreground">{t('pages.encyclopediaNoSearchMatch')}</p>
              {hasFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setTopic('all');
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('pages.encyclopediaResetFilter')}</span>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {!activeQuery.isLoading && !activeQuery.isError && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredItems.map((item, idx) => (
              <FadeIn key={item.id} delay={(idx % 4) * 45} className="h-full">
                <SpotlightCard
                  id={item.slug}
                  className="scroll-mt-24 flex h-full flex-col justify-between p-5 sm:p-6 space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-foreground">
                        {item.istilah}
                      </h3>
                      <a
                        href={`#${item.slug}`}
                        className="rounded-sm bg-surface-container px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-primary"
                      >
                        #{item.slug}
                      </a>
                    </div>
                    <p className="text-sm font-medium text-foreground/85">{item.ringkasan}</p>
                  </div>

                  <div className="space-y-3.5 text-sm">
                    <p className="leading-relaxed text-muted-foreground">{item.definisi}</p>

                    {/* Formula block */}
                    <div className="rounded-[10px] border border-border/80 bg-surface-low px-3.5 py-2.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {t('pages.encyclopediaFormulaLabel')}
                      </p>
                      <code className="block text-xs font-medium text-primary break-words tabular-nums">
                        {item.rumus}
                      </code>
                    </div>

                    {/* Example block (tabular-nums) */}
                    {item.contoh && (
                      <div className="text-xs leading-relaxed text-muted-foreground tabular-nums">
                        <strong className="font-semibold text-foreground">
                          {t('pages.encyclopediaExampleLabel')}:
                        </strong>{' '}
                        {item.contoh}
                      </div>
                    )}

                    {/* "Cara Membaca Hasil" callout inside tonal info-container */}
                    {item.cara_membaca && (
                      <div className="flex items-start gap-2.5 rounded-[10px] border border-primary/15 bg-info-container px-3.5 py-2.5 text-xs leading-relaxed text-on-info-container">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <div>
                          <strong className="font-semibold">
                            {t('pages.encyclopediaReadingLabel')}:
                          </strong>{' '}
                          {item.cara_membaca}
                        </div>
                      </div>
                    )}
                  </div>
                </SpotlightCard>
              </FadeIn>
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
