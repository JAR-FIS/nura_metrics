import { z } from 'zod';

/**
 * Shared Zod validation schemas for client forms and server-side API validation.
 * Aligned with Dokumen Master v1.0 Sections 4 & 6.
 */

export const BCRYPT_MAX_UTF8_BYTES = 72;

export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeBrandName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function normalizeFullName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function roundMarginDecimal(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function parseMarginPercentInput(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.').replace(/%$/, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function percentInputToMarginDecimal(percentValue: number): number {
  return roundMarginDecimal(percentValue / 100);
}

export function marginDecimalToPercentNumber(decimalValue: number): number {
  return Math.round(decimalValue * 100_000) / 1000;
}

export interface MarginHppPreview {
  marginPercent: number;
  estimatedHppPercent: number;
  sampleRevenue: number;
  grossMarginBeforeMarketing: number;
  estimatedHpp: number;
}

export function calculateMarginPreview(
  marginPercent: number,
  sampleRevenue = 1_000_000,
): MarginHppPreview | null {
  if (!Number.isFinite(marginPercent) || marginPercent <= 0 || marginPercent > 100) {
    return null;
  }
  const marginDecimal = percentInputToMarginDecimal(marginPercent);
  const estimatedHppPercent = Math.round((100 - marginPercent) * 1000) / 1000;
  const grossMarginBeforeMarketing = Math.round(sampleRevenue * marginDecimal);
  const estimatedHpp = sampleRevenue - grossMarginBeforeMarketing;
  return {
    marginPercent: Math.round(marginPercent * 1000) / 1000,
    estimatedHppPercent,
    sampleRevenue,
    grossMarginBeforeMarketing,
    estimatedHpp,
  };
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, { message: 'validation.usernameMin' })
  .max(30, { message: 'validation.usernameMax' })
  .regex(/^[a-z0-9._-]+$/, { message: 'validation.usernameFormat' });

export const passwordPolicySchema = z
  .string()
  .min(10, { message: 'validation.passwordMin10' })
  .refine((val) => getUtf8ByteLength(val) <= BCRYPT_MAX_UTF8_BYTES, {
    message: 'validation.passwordMaxBytes',
  });

export const loginFormSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, { message: 'validation.usernameMin' }).max(64),
  password: z
    .string()
    .min(1, { message: 'validation.passwordRequired' })
    .refine((val) => getUtf8ByteLength(val) <= BCRYPT_MAX_UTF8_BYTES, {
      message: 'validation.passwordMaxBytes',
    }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, { message: 'validation.passwordRequired' })
      .refine((val) => getUtf8ByteLength(val) <= BCRYPT_MAX_UTF8_BYTES, {
        message: 'validation.passwordMaxBytes',
      }),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, { message: 'validation.passwordRequired' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'validation.passwordMismatch',
  });

export const brandSchema = z.object({
  nama: z.string().transform(normalizeBrandName).pipe(
    z.string().min(2, { message: 'validation.brandNameMin' }).max(80, { message: 'validation.brandNameMax' }),
  ),
  margin: z
    .number({ message: 'validation.marginRange' })
    .finite({ message: 'validation.marginRange' })
    .gt(0, { message: 'validation.marginRange' })
    .lte(1, { message: 'validation.marginRange' })
    .transform(roundMarginDecimal),
  aktif: z.boolean().default(true),
});

export const createBrandSchema = z
  .object({
    nama: z.string().transform(normalizeBrandName).pipe(
      z.string().min(2, { message: 'validation.brandNameMin' }).max(80, { message: 'validation.brandNameMax' }),
    ),
    margin: z
      .number({ message: 'validation.marginRange' })
      .finite({ message: 'validation.marginRange' })
      .gt(0, { message: 'validation.marginRange' })
      .lte(1, { message: 'validation.marginRange' })
      .transform(roundMarginDecimal),
  })
  .strict();

export const updateBrandSchema = z
  .object({
    nama: z
      .string()
      .transform(normalizeBrandName)
      .pipe(
        z.string().min(2, { message: 'validation.brandNameMin' }).max(80, { message: 'validation.brandNameMax' }),
      )
      .optional(),
    margin: z
      .number({ message: 'validation.marginRange' })
      .finite({ message: 'validation.marginRange' })
      .gt(0, { message: 'validation.marginRange' })
      .lte(1, { message: 'validation.marginRange' })
      .transform(roundMarginDecimal)
      .optional(),
    aktif: z.boolean().optional(),
    expectedUpdatedAt: z.string(),
  })
  .strict()
  .refine(
    (data) => data.nama !== undefined || data.margin !== undefined || data.aktif !== undefined,
    { message: 'validation.atLeastOneField' },
  );

export const createUserSchema = z
  .object({
    nama: z.string().transform(normalizeFullName).pipe(
      z.string().min(2, { message: 'validation.fullNameMin' }).max(80, { message: 'validation.fullNameMax' }),
    ),
    username: usernameSchema,
    role: z.enum(['superadmin', 'user']).default('user'),
    temporaryPassword: passwordPolicySchema,
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    aktif: z.boolean(),
    expectedAktif: z.boolean().optional(),
  })
  .strict();

export const resetUserPasswordSchema = z
  .object({
    temporaryPassword: passwordPolicySchema,
  })
  .strict();

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeEntryName(raw: string): string {
  return raw.trim();
}

export const entryCostItemSchema = z
  .object({
    kategori_id: z.string().trim().min(1, { message: 'validation.categoryRequired' }),
    nominal: z
      .number({ message: 'validation.integerNonNegative' })
      .int({ message: 'validation.integerNonNegative' })
      .min(0, { message: 'validation.integerNonNegative' })
      .max(Number.MAX_SAFE_INTEGER, { message: 'validation.integerNonNegative' }),
  })
  .strict();

const isoDateStringSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, { message: 'validation.invalidDate' });

const entryPayloadFields = {
  brand_id: z.string().trim().min(1, { message: 'validation.brandRequired' }),
  tipe: z.string().trim().min(1, { message: 'validation.typeRequired' }),
  nama: z
    .string()
    .transform(normalizeEntryName)
    .pipe(
      z
        .string()
        .min(3, { message: 'validation.entryNameMin' })
        .max(120, { message: 'validation.entryNameMax' }),
    ),
  tujuan: z
    .array(z.string().trim().min(1, { message: 'validation.goalMin' }))
    .min(1, { message: 'validation.goalMin' })
    .refine((items) => new Set(items).size === items.length, {
      message: 'validation.goalUnique',
    }),
  catatan: z
    .string()
    .max(1000, { message: 'validation.notesMax' })
    .optional()
    .default('')
    .transform((v) => v.trim()),
  tanggal_mulai: isoDateStringSchema,
  tanggal_selesai: isoDateStringSchema,
  revenue: z
    .number({ message: 'validation.integerNonNegative' })
    .int({ message: 'validation.integerNonNegative' })
    .min(0, { message: 'validation.integerNonNegative' })
    .max(Number.MAX_SAFE_INTEGER, { message: 'validation.integerNonNegative' }),
  jumlah_order: z
    .number({ message: 'validation.integerNonNegative' })
    .int({ message: 'validation.integerNonNegative' })
    .min(0, { message: 'validation.integerNonNegative' })
    .max(Number.MAX_SAFE_INTEGER, { message: 'validation.integerNonNegative' }),
  costs: z.array(entryCostItemSchema).optional().default([]),
};

export const createEntrySchema = z
  .object(entryPayloadFields)
  .strict()
  .refine((data) => data.tanggal_selesai >= data.tanggal_mulai, {
    path: ['tanggal_selesai'],
    message: 'validation.endDateAfterStart',
  });

export const updateEntrySchema = z
  .object({
    ...entryPayloadFields,
    expectedUpdatedAt: z.string().min(1, { message: 'validation.expectedUpdatedAtRequired' }),
  })
  .strict()
  .refine((data) => data.tanggal_selesai >= data.tanggal_mulai, {
    path: ['tanggal_selesai'],
    message: 'validation.endDateAfterStart',
  });

export const deleteEntrySchema = z
  .object({
    expectedUpdatedAt: z.string().min(1).optional(),
  })
  .strict();

export const entriesQuerySchema = z.object({
  brandId: z.string().trim().optional(),
  month: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^\d{4}-(0[1-9]|1[0-2])$/.test(val), {
      message: 'validation.invalidMonth',
    }),
  tipe: z.string().trim().optional(),
  tujuan: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
});

export const entrySchema = z
  .object({
    brand_id: z.string().trim().min(1, { message: 'validation.brandRequired' }),
    tipe: z.string().trim().min(1, { message: 'validation.typeRequired' }),
    nama: z
      .string()
      .trim()
      .min(3, { message: 'validation.entryNameMin' })
      .max(120, { message: 'validation.entryNameMax' }),
    tujuan: z
      .array(z.string().trim().min(1))
      .min(1, { message: 'validation.goalMin' })
      .refine((items) => new Set(items).size === items.length, {
        message: 'validation.goalUnique',
      }),
    catatan: z.string().max(1000, { message: 'validation.notesMax' }).optional().default(''),
    tanggal_mulai: isoDateStringSchema,
    tanggal_selesai: isoDateStringSchema,
    revenue: z
      .number({ message: 'validation.integerNonNegative' })
      .int({ message: 'validation.integerNonNegative' })
      .min(0, { message: 'validation.integerNonNegative' }),
    jumlah_order: z
      .number({ message: 'validation.integerNonNegative' })
      .int({ message: 'validation.integerNonNegative' })
      .min(0, { message: 'validation.integerNonNegative' }),
    costs: z.array(entryCostItemSchema).default([]),
  })
  .refine((data) => data.tanggal_selesai >= data.tanggal_mulai, {
    path: ['tanggal_selesai'],
    message: 'validation.endDateAfterStart',
  });

export function isValidIsoMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

const nonNegativeIntField = z
  .number({ message: 'validation.integerNonNegative' })
  .int({ message: 'validation.integerNonNegative' })
  .min(0, { message: 'validation.integerNonNegative' })
  .max(Number.MAX_SAFE_INTEGER, { message: 'validation.integerNonNegative' });

export const monthlyRecapSchema = z.object({
  brand_id: z.string().trim().min(1, { message: 'validation.brandRequired' }),
  bulan: z.string().trim().refine(isValidIsoMonth, { message: 'validation.invalidMonth' }),
  total_revenue: nonNegativeIntField,
  total_order: nonNegativeIntField,
  biaya_ads_alwayson: nonNegativeIntField.optional().default(0),
  catatan: z.string().max(1000, { message: 'validation.notesMax' }).optional().default(''),
});

export const createMonthlySchema = z
  .object({
    brand_id: z.string().trim().min(1, { message: 'validation.brandRequired' }),
    bulan: z.string().trim().refine(isValidIsoMonth, { message: 'validation.invalidMonth' }),
    total_revenue: nonNegativeIntField,
    total_order: nonNegativeIntField,
    biaya_ads_alwayson: nonNegativeIntField.optional().default(0),
    catatan: z
      .string()
      .max(1000, { message: 'validation.notesMax' })
      .optional()
      .default('')
      .transform((v) => v.trim()),
  })
  .strict();

export const updateMonthlySchema = z
  .object({
    total_revenue: nonNegativeIntField,
    total_order: nonNegativeIntField,
    biaya_ads_alwayson: nonNegativeIntField.optional().default(0),
    catatan: z
      .string()
      .max(1000, { message: 'validation.notesMax' })
      .optional()
      .default('')
      .transform((v) => v.trim()),
    expectedUpdatedAt: z.string().min(1, { message: 'validation.expectedUpdatedAtRequired' }),
  })
  .strict();

export const deleteMonthlySchema = z
  .object({
    expectedUpdatedAt: z.string().min(1).optional(),
  })
  .strict();

export const monthlyQuerySchema = z.object({
  brandId: z.string().trim().optional(),
  month: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || isValidIsoMonth(val), {
      message: 'validation.invalidMonth',
    }),
  year: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^\d{4}$/.test(val), {
      message: 'validation.invalidYear',
    }),
});

export const dashboardQuerySchema = z.object({
  brand: z.string().trim().min(1).default('all'),
  period: z.enum(['2026-12', 'last-3-months', '2026-10-no-ads', '2026-11-missing-recap']).default('2026-12'),
  compare: z.enum(['true', 'false']).default('true'),
});

export const liveDashboardQuerySchema = z
  .object({
    brand: z.string().trim().min(1).default('all'),
    from: z.string().trim().refine(isValidIsoMonth, { message: 'validation.invalidMonth' }),
    to: z.string().trim().refine(isValidIsoMonth, { message: 'validation.invalidMonth' }),
    compare: z.enum(['true', 'false']).default('true'),
  })
  .refine((data) => data.from <= data.to, {
    path: ['to'],
    message: 'validation.endMonthAfterStart',
  })
  .refine(
    (data) => {
      const [fy, fm] = data.from.split('-').map(Number);
      const [ty, tm] = data.to.split('-').map(Number);
      const span = (ty - fy) * 12 + (tm - fm) + 1;
      return span >= 1 && span <= 36;
    },
    {
      path: ['to'],
      message: 'validation.monthRangeTooLong',
    },
  );

export const workspaceResetSchema = z
  .object({
    password: z.string().min(1, { message: 'validation.passwordRequired' }),
    confirmationPhrase: z
      .string()
      .transform((v) => v.trim())
      .refine((v) => v === 'RESET DATA', {
        message: 'validation.resetConfirmationMismatch',
      }),
  })
  .strict();

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type BrandFormValues = z.infer<typeof brandSchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
export type EntryFormInput = z.input<typeof entrySchema>;
export type EntryFormValues = z.infer<typeof entrySchema>;
export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
export type DeleteEntryInput = z.infer<typeof deleteEntrySchema>;
export type EntriesQueryValues = z.infer<typeof entriesQuerySchema>;
export type MonthlyRecapFormInput = z.input<typeof monthlyRecapSchema>;
export type MonthlyRecapFormValues = z.infer<typeof monthlyRecapSchema>;
export type CreateMonthlyInput = z.infer<typeof createMonthlySchema>;
export type UpdateMonthlyInput = z.infer<typeof updateMonthlySchema>;
export type DeleteMonthlyInput = z.infer<typeof deleteMonthlySchema>;
export type MonthlyQueryValues = z.infer<typeof monthlyQuerySchema>;
export type DashboardQueryValues = z.infer<typeof dashboardQuerySchema>;
export type LiveDashboardQueryValues = z.infer<typeof liveDashboardQuerySchema>;
export type WorkspaceResetInput = z.infer<typeof workspaceResetSchema>;
