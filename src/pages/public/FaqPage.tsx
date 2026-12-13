import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, HelpCircle, RotateCcw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/FadeIn';
import { Input } from '@/components/ui/input';
import { SpotlightCard } from '@/components/ui/SpotlightCard';

export function FaqPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const faqs = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => {
        const num = idx + 1;
        return {
          id: `faq-${num}`,
          num: String(num).padStart(2, '0'),
          q: t(`landing.faq${num}Q`),
          a: t(`landing.faq${num}A`),
        };
      }),
    [t],
  );

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q),
    );
  }, [faqs, search]);

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 sm:py-12 lg:px-10 space-y-8">
      {/* Page Header */}
      <FadeIn>
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-info-container px-3 py-0.5 text-xs font-semibold text-on-info-container">
            <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{t('nav.faq')}</span>
          </span>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t('landing.faqTitle')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t('landing.faqSubtitle')}
          </p>
        </div>
      </FadeIn>

      {/* Search Bar & Counter */}
      <FadeIn delay={60}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('landing.faqSearchPlaceholder')}
              aria-label={t('landing.faqSearchPlaceholder')}
              className="bg-surface pl-9"
            />
          </div>
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {t('landing.faqCountLabel', { shown: filteredFaqs.length, total: faqs.length })}
          </p>
        </div>
      </FadeIn>

      {/* 12-Item PRD 3.2 Accordion */}
      <FadeIn delay={120}>
        {filteredFaqs.length === 0 ? (
          <SpotlightCard className="p-8 text-center">
            <div className="flex flex-col items-center justify-center gap-3">
              <p className="text-sm text-muted-foreground">{t('landing.faqNoMatch')}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setSearch('')}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('landing.faqResetSearch')}</span>
              </Button>
            </div>
          </SpotlightCard>
        ) : (
          <SpotlightCard className="p-2 sm:p-5">
            <Accordion type="single" collapsible className="w-full">
              {filteredFaqs.map((item) => (
                <AccordionItem
                  key={item.id}
                  value={item.id}
                  className="border-b border-border/70 px-3 last:border-b-0"
                >
                  <AccordionTrigger className="py-4 text-left text-sm sm:text-base font-medium hover:no-underline">
                    <span className="flex items-start gap-3.5">
                      <span className="mt-0.5 inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded-sm border border-primary/15 bg-info-container px-1.5 text-xs font-semibold text-primary tabular-nums">
                        {item.num}
                      </span>
                      <span className="leading-snug">{item.q}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 pl-10.5 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </SpotlightCard>
        )}
      </FadeIn>

      {/* Bottom Helpful Links Card */}
      <FadeIn delay={160}>
        <SpotlightCard className="border-primary/20 bg-info-container/50 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-foreground">
                {t('landing.metricsTitle')}
              </h2>
              <p className="text-sm text-muted-foreground">{t('landing.metricsSubtitle')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link to="/ensiklopedia">
                  <BookOpen className="h-4 w-4" />
                  <span>{t('common.viewEncyclopedia')}</span>
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/masuk">
                  <span>{t('landing.primaryCta')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </SpotlightCard>
      </FadeIn>
    </div>
  );
}
