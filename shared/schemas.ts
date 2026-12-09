import { z } from 'zod';

/**
 * Shared Zod validation schemas for client forms and server-side API validation.
 * Aligned with Dokumen Master v1.0 Sections 4 & 6.
 */

export const usernameSchema = z
  .string()
  .trim()
  .min(3, { message: 'validation.usernameMin' })
  .max(30, { message: 'validation.usernameMax' })
  .regex(/^[a-z0-9._-]+$/, { message: 'validation.usernameFormat' });

export const loginFormSchema = z.object({
  username: z.string().trim().min(3, { message: 'validation.usernameMin' }),
  password: z.string().min(1, { message: 'validation.passwordRequired' }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { message: 'validation.passwordRequired' }),
    newPassword: z.string().min(10, { message: 'validation.passwordMin10' }),
    confirmPassword: z.string().min(10, { message: 'validation.passwordMin10' }),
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
