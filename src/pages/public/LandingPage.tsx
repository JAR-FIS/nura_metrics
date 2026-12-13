import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Cpu,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatIDR, formatPercent, formatRatio, type SupportedLocale } from '@shared/format';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/FadeIn';
import { Separator } from '@/components/ui/separator';
import { SpotlightCard } from '@/components/ui/SpotlightCard';

export function LandingPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const [showAllMetrics, setShowAllMetrics] = useState(false);

  const capabilities = [
    { icon: FileSpreadsheet, title: t('landing.cap1Title'), desc: t('landing.cap1Desc') },
    { icon: CalendarRange, title: t('landing.cap2Title'), desc: t('landing.cap2Desc') },
    { icon: Calculator, title: t('landing.cap3Title'), desc: t('landing.cap3Desc') },
    { icon: BarChart3, title: t('landing.cap4Title'), desc: t('landing.cap4Desc') },
  ];

  const steps = [
    { num: '01', icon: ClipboardList, title: t('landing.step1Title'), desc: t('landing.step1Desc') },
    { num: '02', icon: Cpu, title: t('landing.step2Title'), desc: t('landing.step2Desc') },
    { num: '03', icon: LayoutDashboard, title: t('landing.step3Title'), desc: t('landing.step3Desc') },
  ];

  // 8 key metrics — capped to 6 (exactly 2 desktop rows of 3) initially
  const metricsList = [
    { slug: 'roas', tag: 'ROAS', title: t('landing.metric1Title'), desc: t('landing.metric1Desc') },
    { slug: 'roas-gabungan', tag: 'BLENDED', title: t('landing.metric2Title'), desc: t('landing.metric2Desc') },
    { slug: 'break-even-roas', tag: 'BE-ROAS', title: t('landing.metric3Title'), desc: t('landing.metric3Desc') },
    { slug: 'roi', tag: 'ROI', title: t('landing.metric4Title'), desc: t('landing.metric4Desc') },
    { slug: 'mer', tag: 'MER', title: t('landing.metric5Title'), desc: t('landing.metric5Desc') },
    { slug: 'cpa', tag: 'CPA', title: t('landing.metric6Title'), desc: t('landing.metric6Desc') },
    { slug: 'aov', tag: 'AOV', title: t('landing.metric7Title'), desc: t('landing.metric7Desc') },
    { slug: 'surplus-defisit-kotor', tag: 'SDK · LH', title: t('landing.metric8Title'), desc: t('landing.metric8Desc') },
  ];

  const visibleMetrics = showAllMetrics ? metricsList : metricsList.slice(0, 6);

  const businessRules = [
    { code: '01', title: t('landing.rule1Title'), desc: t('landing.rule1Desc') },
    { code: '02', title: t('landing.rule2Title'), desc: t('landing.rule2Desc') },
    { code: '03', title: t('landing.rule3Title'), desc: t('landing.rule3Desc') },
    { code: '04', title: t('landing.rule4Title'), desc: t('landing.rule4Desc') },
    { code: '05', title: t('landing.rule5Title'), desc: t('landing.rule5Desc') },
    { code: '06', title: t('landing.rule6Title'), desc: t('landing.rule6Desc') },
  ];

  return (
    <div>
      {/* 1. Hero Section (Surface Band) */}
      <section className="border-b border-border/80 bg-surface">
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-20">
          <FadeIn className="space-y-6 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-info-container px-3 py-1 text-xs font-semibold text-on-info-container">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{t('landing.eyebrow')}</span>
            </span>

            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.55rem] lg:leading-[1.15] [text-wrap:balance]">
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
          </FadeIn>

          {/* Blue Executive Dashboard Preview Card (Explicitly Simulated Case 3) */}
          <FadeIn delay={100} className="lg:col-span-6 min-w-0">
            <SpotlightCard className="rounded-xl bg-surface-low p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-display font-semibold text-foreground">
                  Brand Nusantara · Des 2026
                </span>
                <span className="inline-flex max-w-full items-center rounded-full border border-primary/20 bg-info-container px-2.5 py-0.5 text-[11px] font-medium leading-snug text-on-info-container whitespace-normal sm:whitespace-nowrap tabular-nums">
                  {t('landing.previewBadge')}
                </span>
              </div>

              {/* 2x2 Tonal KPI Tiles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-border/80 bg-surface p-4 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiRevenue')}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatIDR(150_000_000, locale)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    600 order · AOV {formatIDR(250_000, locale)}
                  </p>
                </div>

                <div className="rounded-md border border-border/80 bg-surface p-4 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiTotalBiaya')}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatIDR(22_000_000, locale)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {t('dashboard.adsSpendPrefix')} {formatIDR(13_000_000, locale)}
                  </p>
                </div>

                <div className="rounded-md border border-success/25 bg-success-container/60 p-4 space-y-1">
                  <p className="text-xs font-medium text-on-success-container/80">
                    {t('dashboard.kpiSdk')}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-on-success-container">
                    {formatIDR(128_000_000, locale)}
                  </p>
                  <IndicatorStatus
                    tone="positive"
                    label={`SDK% ${formatPercent(5.8182, locale, 1)}`}
                  />
                </div>

                <div className="rounded-md border border-success/25 bg-success-container/60 p-4 space-y-1">
                  <p className="text-xs font-medium text-on-success-container/80">
                    {t('dashboard.kpiLabaSetelahHpp')}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-on-success-container">
                    {formatIDR(38_000_000, locale)}
                  </p>
                  <IndicatorStatus
                    tone="positive"
                    label={`ROI ${formatPercent(1.7273, locale, 1)}`}
                  />
                </div>
              </div>

              <Separator />

              {/* ROAS / BE-ROAS / MER Footer Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-DEFAULT border border-primary/15 bg-info-container px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                  <span className="text-on-info-container">
                    <strong className="font-semibold">ROAS Gabungan:</strong>{' '}
                    <span className="font-display font-bold text-primary">
                      {formatRatio(11.54, locale)}
                    </span>
                  </span>
                  <span className="text-on-info-container/80">
                    BE-ROAS {formatRatio(4.23, locale)}
                  </span>
                  <span className="text-on-info-container/80">
                    MER {formatRatio(6.82, locale)}
                  </span>
                </div>
                <IndicatorStatus tone="positive" label={t('dashboard.statusAboveBreakEven')} />
              </div>
            </SpotlightCard>
            <p className="mt-2.5 text-xs text-muted-foreground">{t('landing.previewCaption')}</p>
          </FadeIn>
        </div>
      </section>

      {/* 2. Yang Bisa Dilakukan (Canvas Band) */}
      <section className="mx-auto max-w-[1120px] px-6 py-16 sm:px-10 lg:px-12">
        <FadeIn>
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t('landing.capabilitiesTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t('landing.capabilitiesSubtitle')}
            </p>
          </div>
        </FadeIn>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <FadeIn key={cap.title} delay={idx * 60} className="h-full">
                <SpotlightCard className="flex h-full flex-col gap-3 p-5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {cap.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{cap.desc}</p>
                </SpotlightCard>
              </FadeIn>
            );
          })}
        </div>
      </section>

      {/* 3. Cara Kerja (Surface Band) */}
      <section className="border-y border-border/80 bg-surface">
        <div className="mx-auto max-w-[1120px] px-6 py-16 sm:px-10 lg:px-12">
          <FadeIn>
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('landing.howItWorksTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('landing.howItWorksSubtitle')}
              </p>
            </div>
          </FadeIn>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <FadeIn key={step.num} delay={idx * 70} className="h-full">
                  <SpotlightCard className="h-full bg-surface-low p-6 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-secondary-container px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container tabular-nums">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
                  </SpotlightCard>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Metrik yang Dihitung — Capped to 2 Rows (6 Cards) + "Lihat lainnya" Button */}
      <section className="mx-auto max-w-[1120px] px-6 py-16 sm:px-10 lg:px-12">
        <FadeIn>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('landing.metricsTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('landing.metricsSubtitle')}
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
              <Link to="/ensiklopedia">
                <BookOpen className="h-4 w-4" />
                <span>{t('common.viewEncyclopedia')}</span>
              </Link>
            </Button>
          </div>
        </FadeIn>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleMetrics.map((metric, idx) => (
            <FadeIn key={metric.slug} delay={(idx % 6) * 50} className="h-full">
              <SpotlightCard className="flex h-full flex-col justify-between gap-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-sm border border-primary/15 bg-info-container px-2 py-0.5 text-[11px] font-semibold text-on-info-container">
                      {metric.tag}
                    </span>
                    <TrendingUp className="h-4 w-4 text-primary/70" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {metric.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{metric.desc}</p>
                </div>
                <Link
                  to={`/ensiklopedia#${metric.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>{t('landing.readMetricLink')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </SpotlightCard>
            </FadeIn>
          ))}
        </div>

        <FadeIn delay={100}>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAllMetrics((prev) => !prev)}
            >
              <span>
                {showAllMetrics ? t('landing.metricsShowLess') : t('landing.metricsShowMore')}
              </span>
              {showAllMetrics ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
            <Button asChild variant="ghost" size="sm" className="text-primary">
              <Link to="/ensiklopedia">
                <span>{t('landing.secondaryCta')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </FadeIn>
      </section>

      {/* 5. Aturan Bisnis Kami (Surface Band) */}
      <section className="border-y border-border/80 bg-surface">
        <div className="mx-auto max-w-[1120px] px-6 py-16 sm:px-10 lg:px-12">
          <FadeIn>
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t('landing.rulesTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('landing.rulesSubtitle')}
              </p>
            </div>
          </FadeIn>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {businessRules.map((rule, idx) => (
              <FadeIn key={rule.code} delay={(idx % 3) * 60} className="h-full">
                <SpotlightCard className="h-full bg-surface-low p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-sm border border-primary/20 bg-info-container px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                      {rule.code}
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {rule.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{rule.desc}</p>
                </SpotlightCard>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Compact FAQ CTA Card (links to dedicated /faq page) */}
      <section className="mx-auto max-w-[1120px] px-6 py-14 sm:px-10 lg:px-12">
        <FadeIn>
          <SpotlightCard className="border-primary/20 bg-info-container/45 p-6 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-surface text-primary shadow-xs">
                  <HelpCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                    {t('landing.faqCtaTitle')}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {t('landing.faqCtaDesc')}
                  </p>
                </div>
              </div>

              <Button asChild className="shrink-0 self-start sm:self-auto">
                <Link to="/faq">
                  <span>{t('landing.faqCtaButton')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </SpotlightCard>
        </FadeIn>
      </section>
    </div>
  );
}
