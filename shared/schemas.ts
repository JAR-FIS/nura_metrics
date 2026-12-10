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
  nama: z.string().trim().min(2, { message: 'validation.brandNameMin' }).max(80),
  margin: z
    .number()
    .gt(0, { message: 'validation.marginRange' })
    .lte(1, { message: 'validation.marginRange' }),
  aktif: z.boolean().default(true),
});

export const entryCostItemSchema = z.object({
  kategori_id: z.string().min(1),
  nominal: z.number().int().min(0),
});

export const entrySchema = z
  .object({
    brand_id: z.string().min(1),
    tipe: z.enum(['CAMPAIGN', 'EVENT_PAMERAN', 'EVENT_BULANAN']),
    nama: z.string().trim().min(3).max(120),
    tujuan: z.array(z.enum(['CLOSING', 'ENGAGEMENT', 'FOLLOWERS', 'VIRAL'])).min(1),
    catatan: z.string().max(1000).optional().default(''),
    tanggal_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    tanggal_selesai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    revenue: z.number().int().min(0),
    jumlah_order: z.number().int().min(0),
    costs: z.array(entryCostItemSchema).default([]),
  })
  .refine((data) => data.tanggal_selesai >= data.tanggal_mulai, {
    path: ['tanggal_selesai'],
    message: 'validation.endDateAfterStart',
  });

export const monthlyRecapSchema = z.object({
  brand_id: z.string().min(1),
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  total_revenue: z.number().int().min(0),
  total_order: z.number().int().min(0),
  biaya_ads_alwayson: z.number().int().min(0).default(0),
  catatan: z.string().max(1000).optional().default(''),
});

export const dashboardQuerySchema = z.object({
  brand: z.string().trim().min(1).default('all'),
  period: z.enum(['2026-12', 'last-3-months', '2026-10-no-ads', '2026-11-missing-recap']).default('2026-12'),
  compare: z.enum(['true', 'false']).default('true'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type BrandFormValues = z.infer<typeof brandSchema>;
export type EntryFormInput = z.input<typeof entrySchema>;
export type EntryFormValues = z.infer<typeof entrySchema>;
export type MonthlyRecapFormInput = z.input<typeof monthlyRecapSchema>;
export type MonthlyRecapFormValues = z.infer<typeof monthlyRecapSchema>;
export type DashboardQueryValues = z.infer<typeof dashboardQuerySchema>;
