import { describe, expect, it } from 'vitest';
import {
  aggregateDashboardPeriod,
  calcPercentDelta,
  calcPpDelta,
  calculateEntryMetrics,
  calculateMonthlyMetrics,
  calculatePeriodDeltas,
  checkMon04Warning,
  deriveEntryMonthWib,
  getComparisonPeriod,
  getDeltaTone,
  listMonthsInRange,
} from '../shared/calc';
import { formatIDR, formatPercent, formatRatio } from '../shared/format';

describe('shared/calc — Per-Entry Calculation Engine (Phase 03)', () => {
  it('Master Test Case 1 (Payday Sale): computes exact metrics and green indicator', () => {
    const metrics = calculateEntryMetrics({
      revenue: 40_000_000,
      jumlah_order: 200,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 8_000_000, is_ads: true },
        { nominal: 2_000_000, is_ads: false },
      ],
    });

    expect(metrics.totalBiaya).toBe(10_000_000);
    expect(metrics.biayaAds).toBe(8_000_000);
    expect(metrics.roas).toBeCloseTo(5.0, 10);
    expect(metrics.beRoas).toBeCloseTo(3.125, 10);
    expect(metrics.roi).toBeCloseTo(0.6, 10);
    expect(metrics.cpa).toBeCloseTo(50_000, 10);
    expect(metrics.aov).toBeCloseTo(200_000, 10);
    expect(metrics.sdk).toBe(30_000_000);
    expect(metrics.sdkPercent).toBeCloseTo(3.0, 10);
    expect(metrics.labaSetelahHpp).toBe(6_000_000);
    expect(metrics.indicator).toBe('green');
    expect(metrics.indicatorTone).toBe('positive');
    expect(metrics.indicatorReason).toBe('above_breakeven');

    // Display formatting verification
    expect(formatRatio(metrics.roas, 'id')).toBe('5,00x');
    expect(formatRatio(metrics.beRoas, 'id')).toBe('3,13x');
    expect(formatRatio(metrics.beRoas, 'en')).toBe('3.13x');
    expect(formatPercent(metrics.roi, 'id', 1)).toBe('60,0%');
    expect(formatPercent(metrics.sdkPercent, 'id', 1)).toBe('300,0%');
    expect(formatIDR(metrics.cpa, 'id')).toBe('Rp50.000');
    expect(formatIDR(metrics.aov, 'id')).toBe('Rp200.000');
    expect(formatIDR(metrics.sdk, 'id')).toBe('Rp30.000.000');
    expect(formatIDR(metrics.labaSetelahHpp, 'id')).toBe('Rp6.000.000');
  });

  it('Master Test Case 2 (Event Pameran): no Ads yields null ROAS/BE-ROAS and neutral indicator even with negative LH', () => {
    const metrics = calculateEntryMetrics({
      revenue: 12_000_000,
      jumlah_order: 40,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 6_000_000, is_ads: false },
        { nominal: 1_000_000, is_ads: false },
      ],
    });

    expect(metrics.totalBiaya).toBe(7_000_000);
    expect(metrics.biayaAds).toBe(0);
    expect(metrics.roas).toBeNull();
    expect(metrics.beRoas).toBeNull();
    expect(metrics.roi).toBeCloseTo(-2_200_000 / 7_000_000, 10);
    expect(metrics.cpa).toBeCloseTo(175_000, 10);
    expect(metrics.aov).toBeCloseTo(300_000, 10);
    expect(metrics.sdk).toBe(5_000_000);
    expect(metrics.sdkPercent).toBeCloseTo(5_000_000 / 7_000_000, 10);
    expect(metrics.labaSetelahHpp).toBe(-2_200_000);
    expect(metrics.indicator).toBe('neutral');
    expect(metrics.indicatorTone).toBe('neutral');
    expect(metrics.indicatorReason).toBe('no_ads');

    // Display formatting verification
    expect(formatRatio(metrics.roas, 'id')).toBe('–');
    expect(formatRatio(metrics.beRoas, 'id')).toBe('–');
    expect(formatPercent(metrics.roi, 'en', 1)).toBe('-31.4%');
    expect(formatPercent(metrics.sdkPercent, 'en', 1)).toBe('71.4%');
    expect(formatIDR(metrics.labaSetelahHpp, 'id')).toBe('-Rp2.200.000');
  });

  it('handles zero cost rows cleanly with zero NaN/Infinity', () => {
    const metrics = calculateEntryMetrics({
      revenue: 15_000_000,
      jumlah_order: 50,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [],
    });

    expect(metrics.totalBiaya).toBe(0);
    expect(metrics.biayaAds).toBe(0);
    expect(metrics.roas).toBeNull();
    expect(metrics.beRoas).toBeNull();
    expect(metrics.roi).toBeNull();
    expect(metrics.sdkPercent).toBeNull();
    expect(metrics.cpa).toBe(0);
    expect(metrics.aov).toBe(300_000);
    expect(metrics.sdk).toBe(15_000_000);
    expect(metrics.labaSetelahHpp).toBe(6_000_000);
    expect(metrics.indicator).toBe('neutral');
  });

  it('handles zero orders cleanly (CPA and AOV are null)', () => {
    const metrics = calculateEntryMetrics({
      revenue: 0,
      jumlah_order: 0,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [{ nominal: 2_000_000, is_ads: true }],
    });

    expect(metrics.cpa).toBeNull();
    expect(metrics.aov).toBeNull();
    expect(metrics.roas).toBe(0);
    expect(metrics.beRoas).toBeCloseTo(2.5, 10);
    expect(metrics.roi).toBe(-1);
    expect(metrics.sdk).toBe(-2_000_000);
    expect(metrics.labaSetelahHpp).toBe(-2_000_000);
    expect(metrics.indicator).toBe('red');
    expect(metrics.indicatorTone).toBe('negative');
    expect(metrics.indicatorReason).toBe('below_breakeven');
  });

  it('returns green indicator when ROAS === BE-ROAS with CLOSING goal and BA > 0', () => {
    // Margin 0.4, TB 10_000_000, BA 8_000_000 => BE-ROAS = 3.125
    // Revenue = 25_000_000 => ROAS = 25_000_000 / 8_000_000 = 3.125 (LH = 0)
    const metrics = calculateEntryMetrics({
      revenue: 25_000_000,
      jumlah_order: 100,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 8_000_000, is_ads: true },
        { nominal: 2_000_000, is_ads: false },
      ],
    });

    expect(metrics.roas).toBeCloseTo(3.125, 10);
    expect(metrics.beRoas).toBeCloseTo(3.125, 10);
    expect(metrics.labaSetelahHpp).toBe(0);
    expect(metrics.indicator).toBe('green');
    expect(metrics.indicatorTone).toBe('positive');
    expect(metrics.indicatorReason).toBe('above_breakeven');
  });

  it('returns neutral indicator for non-Closing goal even when BA > 0 and LH/ROI are negative', () => {
    const metrics = calculateEntryMetrics({
      revenue: 4_000_000,
      jumlah_order: 20,
      margin_snapshot: 0.35,
      tujuan: ['VIRAL', 'FOLLOWERS'],
      costs: [
        { nominal: 5_000_000, is_ads: true },
        { nominal: 2_000_000, is_ads: false },
      ],
    });

    expect(metrics.biayaAds).toBe(5_000_000);
    expect(metrics.roas).toBeCloseTo(0.8, 10);
    expect(metrics.beRoas).toBeCloseTo(4.0, 10);
    expect(metrics.labaSetelahHpp).toBeLessThan(0);
    expect(metrics.roi).toBeLessThan(0);
    expect(metrics.indicator).toBe('neutral');
    expect(metrics.indicatorTone).toBe('neutral');
    expect(metrics.indicatorReason).toBe('non_closing');
  });

  it('excludes soft-deleted cost rows and derives WIB month accurately', () => {
    const metrics = calculateEntryMetrics({
      revenue: 40_000_000,
      jumlah_order: 200,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 8_000_000, is_ads: true, dihapus: false },
        { nominal: 99_000_000, is_ads: true, dihapus: true },
        { nominal: 2_000_000, is_ads: false, dihapus: false },
      ],
    });

    expect(metrics.totalBiaya).toBe(10_000_000);
    expect(metrics.biayaAds).toBe(8_000_000);
    expect(metrics.roas).toBe(5);
    expect(deriveEntryMonthWib('2026-12-12')).toBe('2026-12');
    expect(deriveEntryMonthWib('invalid')).toBe('');
  });
});

describe('shared/calc — Monthly per-Brand Calculation Engine (Phase 04)', () => {
  it('Master Test Case 3 (Monthly December): Case 1 + Case 2 entries + Ads Always-On Rp5.000.000', () => {
    const case1 = calculateEntryMetrics({
      revenue: 40_000_000,
      jumlah_order: 200,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 8_000_000, is_ads: true },
        { nominal: 2_000_000, is_ads: false },
      ],
    });
    const case2 = calculateEntryMetrics({
      revenue: 12_000_000,
      jumlah_order: 40,
      margin_snapshot: 0.4,
      tujuan: ['CLOSING'],
      costs: [
        { nominal: 6_000_000, is_ads: false },
        { nominal: 1_000_000, is_ads: false },
      ],
    });

    const monthly = calculateMonthlyMetrics({
      total_revenue: 150_000_000,
      total_order: 600,
      biaya_ads_alwayson: 5_000_000,
      margin_snapshot: 0.4,
      entries: [
        { revenue: 40_000_000, totalBiaya: case1.totalBiaya, biayaAds: case1.biayaAds },
        { revenue: 12_000_000, totalBiaya: case2.totalBiaya, biayaAds: case2.biayaAds },
      ],
    });

    expect(monthly.entriesTotalBiaya).toBe(17_000_000);
    expect(monthly.entriesBiayaAds).toBe(8_000_000);
    expect(monthly.entriesRevenue).toBe(52_000_000);
    expect(monthly.totalBiaya).toBe(22_000_000);
    expect(monthly.biayaAds).toBe(13_000_000);
    expect(monthly.roasGabungan).toBeCloseTo(150_000_000 / 13_000_000, 10);
    expect(monthly.beRoasGabungan).toBeCloseTo(22_000_000 / (13_000_000 * 0.4), 10);
    expect(monthly.mer).toBeCloseTo(150_000_000 / 22_000_000, 10);
    expect(monthly.roi).toBeCloseTo(38_000_000 / 22_000_000, 10);
    expect(monthly.cpa).toBeCloseTo(22_000_000 / 600, 10);
    expect(monthly.aov).toBeCloseTo(250_000, 10);
    expect(monthly.sdk).toBe(128_000_000);
    expect(monthly.sdkPercent).toBeCloseTo(128_000_000 / 22_000_000, 10);
    expect(monthly.sdkPercent).toBeCloseTo(monthly.mer! - 1, 10);
    expect(monthly.lh).toBe(38_000_000);
    expect(monthly.labaSetelahHpp).toBe(38_000_000);
    expect(monthly.roasIndicator).toBe('green');
    expect(monthly.sdkIndicator).toBe('green');
    expect(monthly.lhIndicator).toBe('green');

    // Display formatting verification
    expect(formatRatio(monthly.roasGabungan, 'id')).toBe('11,54x');
    expect(formatRatio(monthly.beRoasGabungan, 'id')).toBe('4,23x');
    expect(formatRatio(monthly.mer, 'id')).toBe('6,82x');
    expect(formatPercent(monthly.roi, 'id', 2)).toBe('172,73%');
    expect(formatIDR(monthly.cpa, 'id')).toBe('Rp36.667');
    expect(formatIDR(monthly.aov, 'id')).toBe('Rp250.000');
    expect(formatPercent(monthly.sdkPercent, 'id', 2)).toBe('581,82%');

    // MON-04: 52M <= 150M => null
    expect(
      checkMon04Warning({
        brandId: 'brand-nusantara',
        brandName: 'Brand Nusantara',
        month: '2026-12',
        entriesRevenue: monthly.entriesRevenue,
        monthlyRevenue: 150_000_000,
      }),
    ).toBeNull();
  });

  it('Master Test Case 4 (Month without entries & zero Always-On Ads): CPA is 0, ratios are null, indicators accurate', () => {
    const monthly = calculateMonthlyMetrics({
      total_revenue: 80_000_000,
      total_order: 320,
      biaya_ads_alwayson: 0,
      margin_snapshot: 0.4,
      entries: [],
    });

    expect(monthly.totalBiaya).toBe(0);
    expect(monthly.biayaAds).toBe(0);
    expect(monthly.roasGabungan).toBeNull();
    expect(monthly.beRoasGabungan).toBeNull();
    expect(monthly.mer).toBeNull();
    expect(monthly.roi).toBeNull();
    expect(monthly.cpa).toBe(0);
    expect(formatIDR(monthly.cpa, 'id')).toBe('Rp0');
    expect(monthly.aov).toBe(250_000);
    expect(monthly.sdk).toBe(80_000_000);
    expect(monthly.sdkPercent).toBeNull();
    expect(monthly.lh).toBe(32_000_000);
    expect(monthly.roasIndicator).toBe('neutral');
    expect(monthly.sdkIndicator).toBe('green');
    expect(monthly.lhIndicator).toBe('green');
  });

  it('handles monthly edge cases: zero orders, negative LH with positive SDK, ROAS === BE-ROAS, and MON-04 trigger', () => {
    // Order_bln = 0 => CPA = null, AOV = null
    const zeroOrders = calculateMonthlyMetrics({
      total_revenue: 0,
      total_order: 0,
      biaya_ads_alwayson: 2_000_000,
      margin_snapshot: 0.4,
      entries: [],
    });
    expect(zeroOrders.cpa).toBeNull();
    expect(zeroOrders.aov).toBeNull();
    expect(zeroOrders.roasIndicator).toBe('red');
    expect(zeroOrders.sdkIndicator).toBe('red');
    expect(zeroOrders.lhIndicator).toBe('red');

    // Positive SDK (+5M) but negative LH (-2.2M)
    const mixedProfit = calculateMonthlyMetrics({
      total_revenue: 12_000_000,
      total_order: 40,
      biaya_ads_alwayson: 7_000_000,
      margin_snapshot: 0.4,
      entries: [],
    });
    expect(mixedProfit.sdk).toBe(5_000_000);
    expect(mixedProfit.lh).toBe(-2_200_000);
    expect(mixedProfit.sdkIndicator).toBe('green');
    expect(mixedProfit.lhIndicator).toBe('red');
    expect(mixedProfit.roasIndicator).toBe('red');

    // Exact break-even: ROAS Gabungan === BE-ROAS Gabungan => green
    // Margin 0.4, TB 10M, BA 8M => BE-ROAS = 3.125; Rev 25M => ROAS = 3.125
    const breakEven = calculateMonthlyMetrics({
      total_revenue: 25_000_000,
      total_order: 100,
      biaya_ads_alwayson: 0,
      margin_snapshot: 0.4,
      entries: [{ revenue: 25_000_000, totalBiaya: 10_000_000, biayaAds: 8_000_000 }],
    });
    expect(breakEven.roasGabungan).toBeCloseTo(3.125, 10);
    expect(breakEven.beRoasGabungan).toBeCloseTo(3.125, 10);
    expect(breakEven.lh).toBe(0);
    expect(breakEven.roasIndicator).toBe('green');
    expect(breakEven.lhIndicator).toBe('green');

    // MON-04 triggered when entriesRevenue > monthlyRevenue
    const mon04 = checkMon04Warning({
      brandId: 'brand-nusantara',
      brandName: 'Brand Nusantara',
      month: '2026-12',
      entriesRevenue: 60_000_000,
      monthlyRevenue: 50_000_000,
    });
    expect(mon04).toEqual({
      brandId: 'brand-nusantara',
      brandName: 'Brand Nusantara',
      month: '2026-12',
      entriesRevenue: 60_000_000,
      monthlyRevenue: 50_000_000,
      difference: 10_000_000,
    });
  });
});

describe('shared/calc — Dashboard Cross-Month / Cross-Brand Aggregation & Comparison (Phase 05)', () => {
  it('computes inclusive month lists and equal-length comparison periods across year boundaries', () => {
    expect(listMonthsInRange('2026-10', '2026-12')).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(listMonthsInRange('2026-12', '2026-10')).toEqual([]);

    expect(getComparisonPeriod('2026-12', '2026-12')).toEqual({ from: '2026-11', to: '2026-11' });
    expect(getComparisonPeriod('2026-10', '2026-12')).toEqual({ from: '2026-07', to: '2026-09' });
    expect(getComparisonPeriod('2026-01', '2026-01')).toEqual({ from: '2025-12', to: '2025-12' });
    expect(getComparisonPeriod('2026-01', '2026-03')).toEqual({ from: '2025-10', to: '2025-12' });
  });

  it('aggregates cross-brand/cross-month metrics from summed components rather than averaging ratios', () => {
    // Brand A: Rev 100M, margin 40% (GP=40M), TB 20M, BA 10M, Orders 400
    // Brand B: Rev 50M,  margin 60% (GP=30M), TB 10M, BA 5M,  Orders 100
    // Summed: Rev 150M, GP 70M (effectiveMargin = 70/150 = 0.466667 != simple avg 0.50),
    //         TB 30M, BA 15M, Orders 500
    // BE-ROAS Gabungan = (TB * Rev) / (BA * GP) = (30M * 150M) / (15M * 70M) = 300 / 70 = 4.285714...
    // (Simple average of Brand A BE-ROAS 5.0 and Brand B BE-ROAS 3.333 would be 4.1667 — WRONG!)
    const agg = aggregateDashboardPeriod([
      {
        total_revenue: 100_000_000,
        total_order: 400,
        biaya_ads_alwayson: 2_000_000,
        margin_snapshot: 0.4,
        entries_tb: 18_000_000,
        entries_ba: 8_000_000,
      },
      {
        total_revenue: 50_000_000,
        total_order: 100,
        biaya_ads_alwayson: 1_000_000,
        margin_snapshot: 0.6,
        entries_tb: 9_000_000,
        entries_ba: 4_000_000,
      },
    ]);

    expect(agg.hasData).toBe(true);
    expect(agg.recapCount).toBe(2);
    expect(agg.components).toEqual({
      revenue: 150_000_000,
      orders: 500,
      totalBiaya: 30_000_000,
      biayaAds: 15_000_000,
      grossProfit: 70_000_000,
    });
    expect(agg.metrics.effectiveMargin).toBeCloseTo(70 / 150, 10);
    expect(agg.metrics.roasGabungan).toBeCloseTo(10.0, 10);
    expect(agg.metrics.beRoasGabungan).toBeCloseTo((30 * 150) / (15 * 70), 10);
    expect(agg.metrics.mer).toBeCloseTo(5.0, 10);
    expect(agg.metrics.lh).toBe(40_000_000);
    expect(agg.metrics.roi).toBeCloseTo(40 / 30, 10);
    expect(agg.metrics.cpa).toBe(60_000);
    expect(agg.metrics.aov).toBe(300_000);
    expect(agg.metrics.sdk).toBe(120_000_000);
    expect(agg.metrics.sdkPercent).toBeCloseTo(4.0, 10);
    expect(agg.metrics.roasIndicator).toBe('green');
    expect(agg.metrics.sdkIndicator).toBe('green');
    expect(agg.metrics.lhIndicator).toBe('green');
  });

  it('returns null metrics and neutral indicators when period has zero monthly recaps', () => {
    const empty = aggregateDashboardPeriod([]);
    expect(empty.hasData).toBe(false);
    expect(empty.recapCount).toBe(0);
    expect(empty.metrics.revenue).toBeNull();
    expect(empty.metrics.sdk).toBeNull();
    expect(empty.metrics.lh).toBeNull();
    expect(empty.metrics.roasGabungan).toBeNull();
    expect(empty.metrics.roasIndicator).toBe('neutral');
    expect(empty.metrics.sdkIndicator).toBe('neutral');
    expect(empty.metrics.lhIndicator).toBe('neutral');
  });

  it('computes percent & pp deltas accurately, returns null on zero/missing previous period, and applies inverse CPA polarity', () => {
    expect(calcPercentDelta(150, 100)).toBeCloseTo(0.5, 10);
    expect(calcPercentDelta(150, 0)).toBeNull();
    expect(calcPercentDelta(null, 100)).toBeNull();
    expect(calcPpDelta(1.75, 1.5)).toBeCloseTo(25, 10);

    // CPA inverse polarity: lower CPA is positive (green), higher CPA is negative (red)
    expect(getDeltaTone(-0.15, 'lower_better')).toBe('positive');
    expect(getDeltaTone(0.15, 'lower_better')).toBe('negative');
    expect(getDeltaTone(0.15, 'higher_better')).toBe('positive');
    expect(getDeltaTone(0.15, 'neutral')).toBe('neutral');

    const prev = aggregateDashboardPeriod([
      {
        total_revenue: 100_000_000,
        total_order: 400,
        biaya_ads_alwayson: 10_000_000,
        margin_snapshot: 0.4,
        entries_tb: 10_000_000,
        entries_ba: 0,
      },
    ]);
    // prev: Rev 100M, TB 20M, BA 10M, Orders 400, CPA 50_000, ROI = (40-20)/20 = 1.0 (100%)
    const curr = aggregateDashboardPeriod([
      {
        total_revenue: 150_000_000,
        total_order: 600,
        biaya_ads_alwayson: 10_000_000,
        margin_snapshot: 0.4,
        entries_tb: 14_000_000,
        entries_ba: 5_000_000,
      },
    ]);
    // curr: Rev 150M (+50%), TB 24M (+20%), Orders 600 (+50%), CPA 40_000 (-20% => positive!), ROI = (60-24)/24 = 1.5 (+50 pp!)
    const deltas = calculatePeriodDeltas(curr, prev);
    expect(deltas.revenue.value).toBeCloseTo(0.5, 10);
    expect(deltas.revenue.tone).toBe('positive');
    expect(deltas.totalBiaya.value).toBeCloseTo(0.2, 10);
    expect(deltas.totalBiaya.tone).toBe('neutral');
    expect(deltas.cpa.value).toBeCloseTo(-0.2, 10);
    expect(deltas.cpa.tone).toBe('positive');
    expect(deltas.roi.unit).toBe('pp');
    expect(deltas.roi.value).toBeCloseTo(50, 10);
    expect(deltas.roi.tone).toBe('positive');

    // Missing previous period => all deltas null
    const noPrevDeltas = calculatePeriodDeltas(curr, aggregateDashboardPeriod([]));
    expect(noPrevDeltas.revenue.value).toBeNull();
    expect(noPrevDeltas.roi.value).toBeNull();
    expect(noPrevDeltas.cpa.value).toBeNull();
  });
});
