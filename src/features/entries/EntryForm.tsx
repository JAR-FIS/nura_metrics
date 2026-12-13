import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Calendar,
  Check,
  FileText,
  Info,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  calculateEntryMetrics,
  deriveEntryMonth,
  type EntryCostCalcInput,
} from '@shared/calc';
import { formatIDR, type SupportedLocale } from '@shared/format';
import { entrySchema, marginDecimalToPercentNumber } from '@shared/schemas';
import type {
  BrandRecord,
  CategoryRecord,
  EntryWithMetrics,
  OptionRecord,
} from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppSelect } from '@/components/ui/select';
import { getLocalTodayIsoDate } from '@/lib/date-format';
import { cn } from '@/lib/utils';
import { EntryLivePreview } from './EntryLivePreview';
import {
  formatIntegerInputDisplay,
  parseFormattedIntegerInput,
} from './entry-helpers';

export interface EntryFormSubmitPayload {
  brand_id: string;
  tipe: string;
  nama: string;
  tujuan: string[];
  catatan: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  revenue: number;
  jumlah_order: number;
  costs: Array<{ kategori_id: string; nominal: number }>;
}

interface CostRowDraft {
  key: string;
  kategori_id: string;
  nominal: number;
  // Preserved snapshot metadata for existing rows whose category was later deactivated
  fallbackName?: string;
  fallbackNameEn?: string;
  fallbackIsAds?: boolean;
}

interface EntryFormProps {
  mode: 'create' | 'edit';
  initialEntry?: EntryWithMetrics;
  activeBrands: BrandRecord[];
  activeCategories: CategoryRecord[];
  activeOptions: OptionRecord[];
  isSubmitting: boolean;
  serverError: string | null;
  onSubmit: (payload: EntryFormSubmitPayload) => void;
  onCancel: () => void;
}

function makeRowKey(): string {
  return `cost-${Math.random().toString(36).slice(2, 10)}`;
}

export function EntryForm({
  mode,
  initialEntry,
  activeBrands,
  activeCategories,
  activeOptions,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
}: EntryFormProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';

  const todayIso = useMemo(() => getLocalTodayIsoDate(), []);

  const typeOptions = useMemo(
    () => activeOptions.filter((o) => o.jenis === 'tipe').sort((a, b) => a.urutan - b.urutan),
    [activeOptions],
  );
  const goalOptions = useMemo(
    () => activeOptions.filter((o) => o.jenis === 'tujuan').sort((a, b) => a.urutan - b.urutan),
    [activeOptions],
  );

  const [brandId, setBrandId] = useState<string>(() => initialEntry?.brand_id ?? '');
  const [tipe, setTipe] = useState<string>(
    () => initialEntry?.tipe ?? typeOptions[0]?.kode ?? 'CAMPAIGN',
  );
  const [nama, setNama] = useState<string>(() => initialEntry?.nama ?? '');
  const [tujuan, setTujuan] = useState<string[]>(() =>
    initialEntry?.tujuan ? [...initialEntry.tujuan] : ['CLOSING'],
  );
  const [catatan, setCatatan] = useState<string>(() => initialEntry?.catatan ?? '');
  const [tanggalMulai, setTanggalMulai] = useState<string>(
    () => initialEntry?.tanggal_mulai ?? todayIso,
  );
  const [tanggalSelesai, setTanggalSelesai] = useState<string>(
    () => initialEntry?.tanggal_selesai ?? todayIso,
  );
  const [revenue, setRevenue] = useState<number>(() => initialEntry?.revenue ?? 0);
  const [jumlahOrder, setJumlahOrder] = useState<number>(() => initialEntry?.jumlah_order ?? 0);
  const [costRows, setCostRows] = useState<CostRowDraft[]>(() => {
    if (!initialEntry) return [];
    return initialEntry.costs.map((c) => ({
      key: c.id || makeRowKey(),
      kategori_id: c.kategori_id,
      nominal: c.nominal,
      fallbackName: c.kategori_nama,
      fallbackNameEn: c.kategori_nama_en || c.kategori_nama,
      fallbackIsAds: c.is_ads,
    }));
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Sync default brand & tipe once meta loads in create mode
  useEffect(() => {
    if (mode === 'create' && !brandId && activeBrands.length > 0) {
      setBrandId(activeBrands[0].id);
    }
  }, [mode, brandId, activeBrands]);

  useEffect(() => {
    if (mode === 'create' && !tipe && typeOptions.length > 0) {
      setTipe(typeOptions[0].kode);
    }
  }, [mode, tipe, typeOptions]);

  // Re-hydrate if initialEntry updates (e.g., after reload from conflict dialog)
  useEffect(() => {
    if (mode === 'edit' && initialEntry) {
      setBrandId(initialEntry.brand_id);
      setTipe(initialEntry.tipe);
      setNama(initialEntry.nama);
      setTujuan([...initialEntry.tujuan]);
      setCatatan(initialEntry.catatan);
      setTanggalMulai(initialEntry.tanggal_mulai);
      setTanggalSelesai(initialEntry.tanggal_selesai);
      setRevenue(initialEntry.revenue);
      setJumlahOrder(initialEntry.jumlah_order);
      setCostRows(
        initialEntry.costs.map((c) => ({
          key: c.id || makeRowKey(),
          kategori_id: c.kategori_id,
          nominal: c.nominal,
          fallbackName: c.kategori_nama,
          fallbackNameEn: c.kategori_nama_en || c.kategori_nama,
          fallbackIsAds: c.is_ads,
        })),
      );
      setFieldErrors({});
    }
  }, [mode, initialEntry]);

  // Available brand choices: active brands + current inactive brand (in edit mode only)
  const selectableBrands = useMemo(() => {
    const list = [...activeBrands];
    if (
      mode === 'edit' &&
      initialEntry &&
      !list.some((b) => b.id === initialEntry.brand_id)
    ) {
      list.unshift({
        id: initialEntry.brand_id,
        nama: initialEntry.brand_nama,
        margin: initialEntry.margin_snapshot,
        aktif: false,
        dibuat_pada: '',
        diubah_pada: '',
        diubah_oleh: '',
      });
    }
    return list;
  }, [activeBrands, mode, initialEntry]);

  const selectedBrand = useMemo(
    () => selectableBrands.find((b) => b.id === brandId) ?? null,
    [selectableBrands, brandId],
  );

  const isBrandChangedInEdit =
    mode === 'edit' && Boolean(initialEntry) && brandId !== initialEntry!.brand_id;

  // Effective margin snapshot used in live calculation preview (matches backend PRD 4.4 rule)
  const effectiveMarginSnapshot = useMemo(() => {
    if (mode === 'edit' && initialEntry) {
      if (!isBrandChangedInEdit) {
        return initialEntry.margin_snapshot;
      }
      return selectedBrand?.margin ?? initialEntry.margin_snapshot;
    }
    return selectedBrand?.margin ?? 0;
  }, [mode, initialEntry, isBrandChangedInEdit, selectedBrand]);

  const categoryMap = useMemo(
    () => new Map(activeCategories.map((c) => [c.id, c])),
    [activeCategories],
  );

  // Build cost calc inputs for live preview & subtotal strip (single source of truth in shared/calc.ts)
  const previewCostInputs: EntryCostCalcInput[] = useMemo(
    () =>
      costRows.map((row) => {
        const activeCat = categoryMap.get(row.kategori_id);
        const isAds = activeCat ? activeCat.is_ads : Boolean(row.fallbackIsAds);
        return {
          nominal: row.nominal,
          is_ads: isAds,
          dihapus: false,
        };
      }),
    [costRows, categoryMap],
  );

  const liveMetrics = useMemo(
    () =>
      calculateEntryMetrics({
        revenue,
        jumlah_order: jumlahOrder,
        margin_snapshot: effectiveMarginSnapshot,
        tujuan,
        costs: previewCostInputs,
      }),
    [revenue, jumlahOrder, effectiveMarginSnapshot, tujuan, previewCostInputs],
  );

  const derivedMonth = deriveEntryMonth(tanggalMulai);

  const toggleGoal = (code: string) => {
    setTujuan((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    setFieldErrors((prev) => {
      if (!prev.tujuan) return prev;
      const next = { ...prev };
      delete next.tujuan;
      return next;
    });
  };

  const handleAddCostRow = () => {
    const defaultCategoryId = activeCategories[0]?.id ?? '';
    setCostRows((prev) => [
      ...prev,
      {
        key: makeRowKey(),
        kategori_id: defaultCategoryId,
        nominal: 0,
      },
    ]);
  };

  const handleUpdateCostCategory = (key: string, nextCatId: string) => {
    setCostRows((prev) =>
      prev.map((row) =>
        row.key === key
          ? {
              ...row,
              kategori_id: nextCatId,
            }
          : row,
      ),
    );
  };

  const handleUpdateCostNominal = (key: string, nextNominal: number) => {
    setCostRows((prev) =>
      prev.map((row) =>
        row.key === key
          ? {
              ...row,
              nominal: nextNominal,
            }
          : row,
      ),
    );
  };

  const handleRemoveCostRow = (key: string) => {
    setCostRows((prev) => prev.filter((row) => row.key !== key));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const candidate: EntryFormSubmitPayload = {
      brand_id: brandId,
      tipe,
      nama: nama.trim(),
      tujuan,
      catatan: catatan.trim(),
      tanggal_mulai: tanggalMulai,
      tanggal_selesai: tanggalSelesai,
      revenue,
      jumlah_order: jumlahOrder,
      costs: costRows.map((r) => ({
        kategori_id: r.kategori_id,
        nominal: r.nominal,
      })),
    };

    const parsed = entrySchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const pathKey = issue.path.join('.') || 'form';
        if (!nextErrors[pathKey]) {
          nextErrors[pathKey] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    onSubmit(candidate);
  };

  const formatMarginPct = (decimal: number): string =>
    new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
      maximumFractionDigits: 2,
    }).format(marginDecimalToPercentNumber(decimal));

  const renderFieldError = (key: string) => {
    const msgKey = fieldErrors[key];
    if (!msgKey) return null;
    return (
      <p className="text-xs text-error" role="alert">
        {t(msgKey)}
      </p>
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Column — Form Blocks */}
      <div className="space-y-6 xl:col-span-7 min-w-0">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Block 1: Informasi */}
        <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
          <CardHeader className="p-6 pb-4 lg:px-7 lg:pt-7">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <CardTitle className="font-display text-base font-semibold">
                  {t('entries.sectionInfo')}
                </CardTitle>
                <CardDescription className="leading-relaxed">
                  {t('entries.sectionInfoDesc')}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 pt-1 lg:px-7 lg:pb-7">
            {mode === 'create' && activeBrands.length === 0 && (
              <div className="flex items-start gap-2.5 rounded-md border border-warning/35 bg-warning-container p-3.5 text-xs leading-relaxed text-on-warning-container">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <span>{t('entries.noActiveBrandsWarning')}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="entry-brand">{t('entries.brandLabel')}</Label>
                <AppSelect
                  id="entry-brand"
                  value={brandId}
                  onChange={(next) => {
                    setBrandId(next);
                    setFieldErrors((prev) => {
                      const nextErrors = { ...prev };
                      delete nextErrors.brand_id;
                      return nextErrors;
                    });
                  }}
                  placeholder={t('entries.brandSelectPlaceholder')}
                  error={Boolean(fieldErrors.brand_id)}
                  options={selectableBrands.map((brand) => ({
                    value: brand.id,
                    label: `${brand.nama} (${formatMarginPct(brand.margin)}%)`,
                    badge: !brand.aktif ? t('entries.brandInactiveTag') : undefined,
                  }))}
                />
                {renderFieldError('brand_id')}
              </div>

              <div className="space-y-2">
                <Label htmlFor="entry-type">{t('entries.typeLabel')}</Label>
                <AppSelect
                  id="entry-type"
                  value={tipe}
                  onChange={setTipe}
                  error={Boolean(fieldErrors.tipe)}
                  options={[
                    ...typeOptions.map((opt) => ({
                      value: opt.kode,
                      label: (isEnglish && opt.label_en) || opt.label,
                    })),
                    ...(mode === 'edit' &&
                    initialEntry &&
                    !typeOptions.some((o) => o.kode === initialEntry.tipe)
                      ? [{ value: initialEntry.tipe, label: initialEntry.tipe }]
                      : []),
                  ]}
                />
                {renderFieldError('tipe')}
              </div>
            </div>

            {/* Margin snapshot helper / edit-brand warning */}
            {selectedBrand && mode === 'create' && (
              <div className="inline-flex items-start gap-2 rounded-md border border-primary/15 bg-info-container/70 px-3.5 py-2.5 text-xs leading-relaxed text-on-info-container">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  {t('entries.brandMarginHelper', {
                    margin: formatMarginPct(selectedBrand.margin),
                  })}
                </span>
              </div>
            )}

            {mode === 'edit' && initialEntry && !isBrandChangedInEdit && (
              <div className="space-y-2">
                <div className="inline-flex items-start gap-2 rounded-md border border-primary/15 bg-info-container/70 px-3.5 py-2.5 text-xs leading-relaxed text-on-info-container">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    {t('entries.brandMarginPreservedHelper', {
                      margin: formatMarginPct(initialEntry.margin_snapshot),
                    })}
                  </span>
                </div>
                {!initialEntry.brand_aktif && (
                  <p className="rounded-md border border-border/80 bg-surface-container px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    {t('entries.brandInactivePreservedNote', {
                      margin: formatMarginPct(initialEntry.margin_snapshot),
                    })}
                  </p>
                )}
              </div>
            )}

            {mode === 'edit' && initialEntry && isBrandChangedInEdit && selectedBrand && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border border-warning/35 bg-warning-container px-3.5 py-3 text-xs leading-relaxed text-on-warning-container"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <span>
                  {t('entries.brandChangeMarginWarning', {
                    oldMargin: formatMarginPct(initialEntry.margin_snapshot),
                    newMargin: formatMarginPct(selectedBrand.margin),
                  })}
                </span>
              </div>
            )}

            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="entry-name">{t('entries.nameLabel')}</Label>
              <Input
                id="entry-name"
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  if (fieldErrors.nama) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.nama;
                      return next;
                    });
                  }
                }}
                maxLength={120}
                placeholder={t('entries.namePlaceholder')}
                className="bg-surface-low"
                aria-invalid={Boolean(fieldErrors.nama)}
              />
              {renderFieldError('nama')}
            </div>

            {/* Goals multi-select chips */}
            <div className="space-y-2">
              <Label>{t('entries.goalsLabel')}</Label>
              <div className="flex flex-wrap gap-2">
                {goalOptions.map((opt) => {
                  const selected = tujuan.includes(opt.kode);
                  const label = (isEnglish && opt.label_en) || opt.label;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleGoal(opt.kode)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors motion-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'border-primary-container bg-primary-container text-on-primary-container shadow-xs'
                          : 'border-border/80 bg-surface-low text-foreground hover:bg-surface-container',
                      )}
                    >
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t('entries.goalsHelper')}
              </p>
              {renderFieldError('tujuan')}
            </div>

            {/* Dates */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="entry-start-date">{t('entries.startDateLabel')}</Label>
                  <Input
                    id="entry-start-date"
                    type="date"
                    value={tanggalMulai}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setTanggalMulai(nextStart);
                      if (nextStart && tanggalSelesai && nextStart > tanggalSelesai) {
                        setTanggalSelesai(nextStart);
                      }
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.tanggal_mulai;
                        delete next.tanggal_selesai;
                        return next;
                      });
                    }}
                    className="bg-surface-low font-mono tabular-nums"
                    aria-invalid={Boolean(fieldErrors.tanggal_mulai)}
                  />
                  {renderFieldError('tanggal_mulai')}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="entry-end-date">{t('entries.endDateLabel')}</Label>
                  <Input
                    id="entry-end-date"
                    type="date"
                    value={tanggalSelesai}
                    min={tanggalMulai || undefined}
                    onChange={(e) => {
                      setTanggalSelesai(e.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.tanggal_selesai;
                        return next;
                      });
                    }}
                    className="bg-surface-low font-mono tabular-nums"
                    aria-invalid={Boolean(fieldErrors.tanggal_selesai)}
                  />
                  {renderFieldError('tanggal_selesai')}
                </div>
              </div>

              {derivedMonth && (
                <div className="inline-flex items-start gap-2 rounded-lg border border-primary/15 bg-info-container px-3.5 py-2 text-xs font-medium leading-relaxed text-on-info-container tabular-nums">
                  <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{t('entries.monthBucketHelper', { month: derivedMonth })}</span>
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="entry-notes">{t('entries.notesLabel')}</Label>
              <textarea
                id="entry-notes"
                rows={3}
                maxLength={1000}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder={t('entries.notesPlaceholder')}
                className="flex w-full rounded-md border border-input bg-surface-low px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors motion-interactive focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {renderFieldError('catatan')}
            </div>
          </CardContent>
        </Card>

        {/* Block 2: Hasil Penjualan */}
        <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
          <CardHeader className="p-6 pb-4 lg:px-7 lg:pt-7">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <CardTitle className="font-display text-base font-semibold">
                  {t('entries.sectionSales')}
                </CardTitle>
                <CardDescription className="leading-relaxed">
                  {t('entries.sectionSalesDesc')}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-1 lg:px-7 lg:pb-7">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="entry-revenue">{t('entries.revenueLabel')}</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-muted-foreground">
                    Rp
                  </span>
                  <Input
                    id="entry-revenue"
                    type="text"
                    inputMode="numeric"
                    value={formatIntegerInputDisplay(revenue, locale)}
                    onChange={(e) => setRevenue(parseFormattedIntegerInput(e.target.value))}
                    className="bg-surface-low pl-9 text-right tabular-nums font-semibold"
                    aria-invalid={Boolean(fieldErrors.revenue)}
                  />
                </div>
                {renderFieldError('revenue')}
              </div>

              <div className="space-y-2">
                <Label htmlFor="entry-orders">{t('entries.ordersLabel')}</Label>
                <div className="relative">
                  <Input
                    id="entry-orders"
                    type="text"
                    inputMode="numeric"
                    value={formatIntegerInputDisplay(jumlahOrder, locale)}
                    onChange={(e) => setJumlahOrder(parseFormattedIntegerInput(e.target.value))}
                    className="bg-surface-low pr-14 text-right tabular-nums font-semibold"
                    aria-invalid={Boolean(fieldErrors.jumlah_order)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-medium text-muted-foreground">
                    order
                  </span>
                </div>
                {renderFieldError('jumlah_order')}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Block 3: Biaya */}
        <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
          <CardHeader className="flex flex-col gap-3 p-6 pb-4 sm:flex-row sm:items-center sm:justify-between lg:px-7 lg:pt-7">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                <Receipt className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <CardTitle className="font-display text-base font-semibold">
                  {t('entries.sectionCosts')}
                </CardTitle>
                <CardDescription className="leading-relaxed">
                  {t('entries.sectionCostsDesc')}
                </CardDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCostRow}
              disabled={activeCategories.length === 0}
              className="self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>{t('entries.addCostRow')}</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 pt-1 lg:px-7 lg:pb-7">
            {costRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/80 bg-surface-low px-5 py-6 text-center text-xs leading-relaxed text-muted-foreground">
                {t('entries.zeroCostNote')}
              </div>
            ) : (
              <div className="space-y-3">
                {costRows.map((row, index) => {
                  const activeCat = categoryMap.get(row.kategori_id);
                  const isPreservedInactiveCat = !activeCat && Boolean(row.fallbackName);
                  const rowIsAds = activeCat ? activeCat.is_ads : Boolean(row.fallbackIsAds);

                  return (
                    <div
                      key={row.key}
                      className="grid grid-cols-1 gap-3 rounded-lg border border-border/80 bg-surface-low p-3.5 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="space-y-1.5 sm:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`cost-cat-${row.key}`} className="text-xs">
                            {t('entries.costCategoryLabel')} #{index + 1}
                          </Label>
                          <span
                            className={cn(
                              'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                              rowIsAds
                                ? 'border-primary/20 bg-info-container text-on-info-container'
                                : 'border-border/70 bg-surface-container text-muted-foreground',
                            )}
                          >
                            {rowIsAds ? t('entries.adsBadge') : t('entries.nonAdsBadge')}
                          </span>
                        </div>
                        <AppSelect
                          id={`cost-cat-${row.key}`}
                          value={row.kategori_id}
                          onChange={(next) => handleUpdateCostCategory(row.key, next)}
                          placeholder={t('entries.costCategoryPlaceholder')}
                          error={Boolean(fieldErrors[`costs.${index}.kategori_id`])}
                          className="bg-surface"
                          options={[
                            ...(isPreservedInactiveCat
                              ? [
                                  {
                                    value: row.kategori_id,
                                    label:
                                      (isEnglish && row.fallbackNameEn) ||
                                      row.fallbackName ||
                                      row.kategori_id,
                                    badge: t('entries.brandInactiveTag'),
                                  },
                                ]
                              : []),
                            ...activeCategories.map((cat) => ({
                              value: cat.id,
                              label: (isEnglish && cat.nama_en) || cat.nama,
                              badge: cat.is_ads ? t('entries.adsBadge') : undefined,
                            })),
                          ]}
                        />
                        {renderFieldError(`costs.${index}.kategori_id`)}
                      </div>

                      <div className="space-y-1.5 sm:col-span-5">
                        <Label htmlFor={`cost-nom-${row.key}`} className="text-xs">
                          {t('entries.costNominalLabel')}
                        </Label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-muted-foreground">
                            Rp
                          </span>
                          <Input
                            id={`cost-nom-${row.key}`}
                            type="text"
                            inputMode="numeric"
                            value={formatIntegerInputDisplay(row.nominal, locale)}
                            onChange={(e) =>
                              handleUpdateCostNominal(
                                row.key,
                                parseFormattedIntegerInput(e.target.value),
                              )
                            }
                            className="bg-surface pl-9 text-right tabular-nums font-semibold"
                          />
                        </div>
                        {renderFieldError(`costs.${index}.nominal`)}
                      </div>

                      <div className="flex justify-end sm:col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveCostRow(row.key)}
                          aria-label={t('entries.removeCostRow')}
                          className="text-muted-foreground hover:bg-error-container hover:text-error"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live subtotals */}
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-warning/25 bg-warning-container/60 p-4 sm:grid-cols-2">
              <div className="flex items-center justify-between sm:block">
                <p className="text-xs font-medium text-on-warning-container/80">
                  {t('entries.subtotalTotalBiaya')}
                </p>
                <p className="font-display text-lg font-bold tabular-nums text-on-warning-container sm:mt-0.5">
                  {formatIDR(liveMetrics.totalBiaya, locale)}
                </p>
              </div>
              <div className="flex items-center justify-between sm:block">
                <p className="text-xs font-medium text-on-warning-container/80">
                  {t('entries.subtotalBiayaAds')}
                </p>
                <p className="font-display text-lg font-bold tabular-nums text-on-warning-container sm:mt-0.5">
                  {formatIDR(liveMetrics.biayaAds, locale)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || (mode === 'create' && activeBrands.length === 0)}
          >
            {isSubmitting
              ? t('pages.savingButton')
              : mode === 'create'
                ? t('entries.saveCreate')
                : t('entries.saveUpdate')}
          </Button>
        </div>
      </div>

      {/* Right Column — Sticky Live Calculation Preview */}
      <div className="xl:col-span-5 min-w-0">
        <EntryLivePreview
          revenue={revenue}
          jumlahOrder={jumlahOrder}
          marginSnapshot={effectiveMarginSnapshot}
          tujuan={tujuan}
          costs={previewCostInputs}
        />
      </div>
    </form>
  );
}
