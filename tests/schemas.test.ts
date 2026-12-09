import { describe, expect, it } from 'vitest';
import {
  brandSchema,
  changePasswordSchema,
  entrySchema,
  loginFormSchema,
  monthlyRecapSchema,
} from '../shared/schemas';

describe('shared/schemas', () => {
  it('validates login credentials shape', () => {
    expect(loginFormSchema.safeParse({ username: 'rina', password: 'secret-value' }).success).toBe(true);
    expect(loginFormSchema.safeParse({ username: 'ab', password: 'secret-value' }).success).toBe(false);
    expect(loginFormSchema.safeParse({ username: 'rina', password: '' }).success).toBe(false);
  });

  it('enforces minimum 10 character password policy and confirmation match', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'old-password',
        newPassword: 'short',
        confirmPassword: 'short',
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'old-password',
        newPassword: 'strong-password-123',
        confirmPassword: 'different-password',
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'old-password',
        newPassword: 'strong-password-123',
        confirmPassword: 'strong-password-123',
      }).success,
    ).toBe(true);
  });

  it('validates brand margin strictly within (0, 1]', () => {
    expect(brandSchema.safeParse({ nama: 'Brand X', margin: 0.4, aktif: true }).success).toBe(true);
    expect(brandSchema.safeParse({ nama: 'Brand X', margin: 0, aktif: true }).success).toBe(false);
    expect(brandSchema.safeParse({ nama: 'Brand X', margin: 1.2, aktif: true }).success).toBe(false);
  });

  it('validates entry date range and required goal selection', () => {
    const valid = entrySchema.safeParse({
      brand_id: 'brand-nusantara',
      tipe: 'CAMPAIGN',
      nama: 'Payday Sale Des',
      tujuan: ['CLOSING'],
      tanggal_mulai: '2026-12-12',
      tanggal_selesai: '2026-12-14',
      revenue: 40_000_000,
      jumlah_order: 200,
      costs: [{ kategori_id: 'cat-ads', nominal: 8_000_000 }],
    });
    expect(valid.success).toBe(true);

    const invalidDate = entrySchema.safeParse({
      brand_id: 'brand-nusantara',
      tipe: 'CAMPAIGN',
      nama: 'Payday Sale Des',
      tujuan: ['CLOSING'],
      tanggal_mulai: '2026-12-14',
      tanggal_selesai: '2026-12-12',
      revenue: 40_000_000,
      jumlah_order: 200,
      costs: [],
    });
    expect(invalidDate.success).toBe(false);

    const noGoals = entrySchema.safeParse({
      brand_id: 'brand-nusantara',
      tipe: 'CAMPAIGN',
      nama: 'Payday Sale Des',
      tujuan: [],
      tanggal_mulai: '2026-12-12',
      tanggal_selesai: '2026-12-14',
      revenue: 0,
      jumlah_order: 0,
      costs: [],
    });
    expect(noGoals.success).toBe(false);
  });

  it('validates monthly recap schema including zero Always-On Ads', () => {
    const res = monthlyRecapSchema.safeParse({
      brand_id: 'brand-nusantara',
      bulan: '2026-10',
      total_revenue: 80_000_000,
      total_order: 320,
      biaya_ads_alwayson: 0,
    });
    expect(res.success).toBe(true);
  });
});
