import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatIDR, formatPercent, formatRatio, type SupportedLocale } from '@shared/format';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export function LandingPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const capabilities = [
    { index: '01', title: t('landing.cap1Title'), desc: t('landing.cap1Desc') },
    { index: '02', title: t('landing.cap2Title'), desc: t('landing.cap2Desc') },
    { index: '03', title: t('landing.cap3Title'), desc: t('landing.cap3Desc') },
    { index: '04', title: t('landing.cap4Title'), desc: t('landing.cap4Desc') },
  ];

  const businessRules = [
    { code: 'BR-01', title: t('landing.rule1Title'), desc: t('landing.rule1Desc') },
    { code: 'BR-02 / BR-05', title: t('landing.rule2Title'), desc: t('landing.rule2Desc') },
    { code: 'BR-03', title: t('landing.rule3Title'), desc: t('landing.rule3Desc') },
    { code: 'BR-10', title: t('landing.rule4Title'), desc: t('landing.rule4Desc') },
  ];

  const faqs = [
    { id: 'faq-1', q: t('landing.faq1Q'), a: t('landing.faq1A') },
    { id: 'faq-2', q: t('landing.faq2Q'), a: t('landing.faq2A') },
    { id: 'faq-3', q: t('landing.faq3Q'), a: t('landing.faq3A') },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <p className="text-xs font-semibold text-primary">{t('landing.eyebrow')}</p>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-[1.15] [text-wrap:balance]">
              {t('landing.headline')}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
              {t('landing.subheadline')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <Link to="/masuk">
                  <span>{t('landing.primaryCta')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/ensiklopedia">
                  <BookOpen className="h-4 w-4" />
                  <span>{t('landing.secondaryCta')}</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Clean Static Dashboard Snapshot Card (Explicitly labeled as Fixture) */}
          <div className="lg:col-span-6">
            <Card className="bg-background">
              <CardContent className="p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Brand Nusantara · Des 2026</span>
                  <span>{t('devBanner.shortLabel')}</span>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t('dashboard.kpiRevenue')}</p>
                    <p className="text-xl font-bold tabular-nums text-foreground">
                      {formatIDR(150_000_000, locale)}
                    </p>
                    <p className="text-xs text-muted-foreground">600 order · AOV {formatIDR(250_000, locale)}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t('dashboard.kpiTotalBiaya')}</p>
                    <p className="text-xl font-bold tabular-nums text-foreground">
                      {formatIDR(22_000_000, locale)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('dashboard.adsSpendPrefix')} {formatIDR(13_000_000, locale)}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t('dashboard.kpiSdk')}</p>
                    <p className="text-lg font-bold tabular-nums text-positive">
                      {formatIDR(128_000_000, locale)}
                    </p>
                    <IndicatorStatus tone="positive" label={`${formatPercent(5.8182, locale, 1)} ${t('dashboard.ofTotalCost')}`} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t('dashboard.kpiLabaSetelahHpp')}</p>
                    <p className="text-lg font-bold tabular-nums text-positive">
                      {formatIDR(38_000_000, locale)}
                    </p>
                    <IndicatorStatus tone="positive" label={`ROI ${formatPercent(1.7273, locale, 1)}`} />
                  </div>
                </div>

                <Separator />

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-4 tabular-nums">
                    <span>
                      <strong className="text-foreground">ROAS Gabungan:</strong>{' '}
                      <span className="font-semibold text-primary">{formatRatio(11.54, locale)}</span>
                    </span>
                    <span className="text-muted-foreground">
                      BE-ROAS {formatRatio(4.23, locale)}
                    </span>
                    <span className="text-muted-foreground">
                      MER {formatRatio(6.82, locale)}
                    </span>
                  </div>
                  <IndicatorStatus tone="positive" label={t('dashboard.statusAboveBreakEven')} />
                </div>
              </CardContent>
            </Card>
            <p className="mt-2.5 text-xs text-muted-foreground">{t('landing.previewCaption')}</p>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{t('landing.capabilitiesTitle')}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{t('landing.capabilitiesSubtitle')}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((cap) => (
            <Card key={cap.index}>
              <CardContent className="p-5 space-y-2.5">
                <p className="text-xs font-mono font-semibold text-primary">{cap.index}</p>
                <h3 className="text-base font-semibold text-foreground">{cap.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{cap.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Business Rules Summary */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">{t('landing.rulesTitle')}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{t('landing.rulesSubtitle')}</p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {businessRules.map((rule) => (
              <div key={rule.code} className="space-y-1.5 border-t border-border pt-4">
                <div className="flex items-center gap-2 text-xs font-mono text-primary">
                  <span>{rule.code}</span>
                </div>
                <h3 className="text-base font-semibold text-foreground">{rule.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{rule.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Foundation */}
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{t('landing.faqTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('landing.footerNote')}</p>
        </div>

        <Accordion type="single" collapsible className="mt-6">
          {faqs.map((item) => (
            <AccordionItem key={item.id} value={item.id}>
              <AccordionTrigger>{item.q}</AccordionTrigger>
              <AccordionContent>{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}
