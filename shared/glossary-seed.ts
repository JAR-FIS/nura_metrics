export interface GlossarySeedTerm {
  slug: string;
  istilah: string;
  istilah_en: string;
  ringkasan: string;
  ringkasan_en: string;
  definisi: string;
  definisi_en: string;
  rumus: string;
  rumus_en: string;
  contoh: string;
  contoh_en: string;
  cara_membaca: string;
  cara_membaca_en: string;
  urutan: number;
  tampil_publik: boolean;
  aktif: boolean;
}

/**
 * 18 canonical Nura Metrics glossary terms (Dokumen Master §7 / Phase 06).
 * Every formula and worked example aligns strictly with shared/calc.ts and Master Test Cases 1–4.
 */
export const CANONICAL_GLOSSARY_TERMS: readonly GlossarySeedTerm[] = [
  {
    slug: 'roas',
    istilah: 'ROAS (Return on Ad Spend)',
    istilah_en: 'ROAS (Return on Ad Spend)',
    ringkasan: 'Rasio pendapatan entri terhadap biaya kategori Ads pada entri tersebut.',
    ringkasan_en: 'Ratio of entry revenue to Ads-flagged spend within that campaign or event.',
    definisi:
      'ROAS per entri mengukur berapa kali lipat revenue yang dihasilkan untuk setiap Rp1 biaya iklan (hanya kategori bertanda Ads). Biaya non-iklan seperti giveaway, sewa booth, atau properti tidak masuk penyebut ROAS.',
    definisi_en:
      'Per-entry ROAS measures how many Rupiah of revenue are generated for every Rp1 spent on Ads-flagged categories. Non-ad costs such as giveaways, booth rentals, or props are excluded from the ROAS denominator.',
    rumus: 'Revenue ÷ Biaya Ads (tampil "–" bila Biaya Ads = 0)',
    rumus_en: 'Revenue ÷ Ads Spend (displays "–" when Ads Spend = 0)',
    contoh:
      'Kasus 1 (Payday Sale): Revenue Rp40.000.000 ÷ Biaya Ads Rp8.000.000 = 5,00x. Kasus 2 (Event Pameran tanpa Ads): tampil "–".',
    contoh_en:
      'Case 1 (Payday Sale): Revenue Rp40,000,000 ÷ Ads Spend Rp8,000,000 = 5.00x. Case 2 (Exhibition without Ads): displays "–".',
    cara_membaca:
      'Untuk entri bertujuan Closing dengan Biaya Ads > 0, bandingkan dengan Break-even ROAS: hijau bila ROAS ≥ BE-ROAS, merah bila ROAS < BE-ROAS. Untuk entri non-Closing atau tanpa Ads, indikator selalu netral.',
    cara_membaca_en:
      'For Closing entries with Ads Spend > 0, compare against Break-even ROAS: green when ROAS ≥ BE-ROAS, red when ROAS < BE-ROAS. Non-Closing or zero-Ads entries always stay neutral.',
    urutan: 1,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'roas-gabungan',
    istilah: 'ROAS Gabungan',
    istilah_en: 'Blended ROAS (ROAS Gabungan)',
    ringkasan: 'Perbandingan Total Revenue bulanan (seluruh kanal) terhadap seluruh Biaya Ads bulanan.',
    ringkasan_en: 'Ratio of total monthly brand revenue (all channels) to total monthly Ads spend.',
    definisi:
      'ROAS di level bulanan dan dashboard menggunakan Total Revenue seluruh penjualan brand pada bulan tersebut (termasuk penjualan di luar campaign) dibagi gabungan Biaya Ads dari seluruh entri aktif ditambah Biaya Ads Always-On.',
    definisi_en:
      'Monthly and dashboard-level ROAS uses total brand revenue across all channels (including non-campaign sales) divided by combined Ads spend from active entries plus Always-On Ads spend.',
    rumus: 'Rev_bln ÷ (BA_entri + Biaya Ads Always-On)',
    rumus_en: 'Monthly Revenue ÷ (Entries Ads Spend + Always-On Ads Spend)',
    contoh:
      'Kasus 3 (Desember): Rp150.000.000 ÷ (Rp8.000.000 + Rp5.000.000) = 11,54x. Kasus 4 (Bulan tanpa Ads): tampil "–".',
    contoh_en:
      'Case 3 (December): Rp150,000,000 ÷ (Rp8,000,000 + Rp5,000,000) = 11.54x. Case 4 (Zero-Ads month): displays "–".',
    cara_membaca:
      'Selalu dievaluasi terhadap Break-even ROAS Gabungan di level bulanan: hijau bila ≥ BE-ROAS (Laba setelah HPP ≥ 0), merah bila di bawah BE-ROAS, dan netral bila Biaya Ads = 0.',
    cara_membaca_en:
      'Always benchmarked against monthly Break-even ROAS: green when ≥ BE-ROAS (Post-COGS Profit ≥ 0), red when below BE-ROAS, and neutral when Ads Spend = 0.',
    urutan: 2,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'break-even-roas',
    istilah: 'Break-even ROAS (BE-ROAS)',
    istilah_en: 'Break-even ROAS (BE-ROAS)',
    ringkasan: 'Nilai ROAS minimum agar Laba setelah HPP mencapai titik impas (Rp0).',
    ringkasan_en: 'Minimum ROAS required for Post-COGS Profit to break even (Rp0).',
    definisi:
      'Titik impas ROAS yang memperhitungkan seluruh Total Biaya (termasuk biaya non-Ads), porsi Biaya Ads, dan Snapshot Margin brand. Pada agregasi lintas bulan/brand, BE-ROAS dihitung dari komponen terjumlah: (TB × Rev) ÷ (BA × Gross Profit).',
    definisi_en:
      'Break-even ROAS threshold factoring in Total Cost (including non-Ads costs), Ads Spend, and the brand Margin Snapshot. Across multi-month or multi-brand aggregates, it is computed from summed components: (TB × Rev) ÷ (BA × Gross Profit).',
    rumus: 'TB ÷ (BA × Margin) · Lintas periode: (TB × Rev) ÷ (BA × GP)',
    rumus_en: 'TB ÷ (BA × Margin) · Multi-period: (TB × Rev) ÷ (BA × GP)',
    contoh:
      'Kasus 1: Rp10.000.000 ÷ (Rp8.000.000 × 0,40) = 3,13x. Kasus 3: Rp22.000.000 ÷ (Rp13.000.000 × 0,40) = 4,23x.',
    contoh_en:
      'Case 1: Rp10,000,000 ÷ (Rp8,000,000 × 0.40) = 3.13x. Case 3: Rp22,000,000 ÷ (Rp13,000,000 × 0.40) = 4.23x.',
    cara_membaca:
      'Selama ROAS ≥ BE-ROAS, Laba setelah HPP pasti ≥ 0. Semakin besar porsi biaya non-Ads atau semakin kecil margin brand, semakin tinggi BE-ROAS yang harus dicapai.',
    cara_membaca_en:
      'Whenever ROAS ≥ BE-ROAS, Post-COGS Profit is guaranteed ≥ 0. Higher non-Ads spend or thinner brand margin raises the required BE-ROAS.',
    urutan: 3,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'roi',
    istilah: 'ROI (Return on Investment)',
    istilah_en: 'ROI (Return on Investment)',
    ringkasan: 'Persentase pengembalian Laba setelah HPP dibandingkan seluruh Total Biaya pemasaran.',
    ringkasan_en: 'Percentage return of Post-COGS Profit relative to Total Marketing Cost.',
    definisi:
      'ROI mengukur seberapa besar keuntungan bersih pemasaran (setelah memperhitungkan HPP melalui Snapshot Margin dan seluruh Total Biaya) sebagai persentase dari modal pemasaran yang dikeluarkan.',
    definisi_en:
      'ROI measures net marketing profitability (after accounting for COGS via Margin Snapshot and all marketing costs) as a percentage of total marketing investment.',
    rumus: '(Revenue × Margin − Total Biaya) ÷ Total Biaya',
    rumus_en: '(Revenue × Margin − Total Cost) ÷ Total Cost',
    contoh:
      'Kasus 1: (Rp40jt × 40% − Rp10jt) ÷ Rp10jt = 60,0%. Kasus 2: -31,4%. Kasus 3: 172,7%. Kasus 4 (TB = 0): tampil "–".',
    contoh_en:
      'Case 1: (Rp40M × 40% − Rp10M) ÷ Rp10M = 60.0%. Case 2: -31.4%. Case 3: 172.7%. Case 4 (TB = 0): displays "–".',
    cara_membaca:
      'ROI positif (> 0%) berarti kegiatan menghasilkan laba setelah HPP; 0% berarti impas; negatif berarti defisit setelah HPP. Perubahan antar periode ditampilkan dalam poin persentase (pp).',
    cara_membaca_en:
      'Positive ROI (> 0%) indicates net profit after COGS; 0% is break-even; negative means a post-COGS deficit. Period-over-period change is reported in percentage points (pp).',
    urutan: 4,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'roas-vs-roi',
    istilah: 'ROAS vs ROI',
    istilah_en: 'ROAS vs ROI',
    ringkasan: 'Perbedaan antara rasio omzet atas biaya iklan (ROAS) dan profitabilitas bersih setelah HPP & semua biaya (ROI).',
    ringkasan_en: 'The difference between ad-spend revenue multiple (ROAS) and post-COGS profitability across all costs (ROI).',
    definisi:
      'ROAS hanya membandingkan Revenue kotor terhadap Biaya Ads (tanpa HPP dan tanpa biaya non-iklan). ROI memasukkan Margin (HPP) dan seluruh Total Biaya (iklan maupun non-iklan) sehingga mencerminkan profitabilitas sebenarnya.',
    definisi_en:
      'ROAS compares gross revenue strictly against Ads spend (excluding COGS and non-ad costs). ROI incorporates Margin (COGS) and every marketing cost to reflect true profitability.',
    rumus: 'ROAS = Rev ÷ BA · ROI = (Rev × Margin − TB) ÷ TB',
    rumus_en: 'ROAS = Rev ÷ Ads · ROI = (Rev × Margin − TB) ÷ TB',
    contoh:
      'Kasus 1: ROAS tampak tinggi di 5,00x (500% omzet atas iklan), sedangkan ROI setelah HPP 60% dan Giveaway Rp2jt adalah 60,0%.',
    contoh_en:
      'Case 1: ROAS looks high at 5.00x (500% revenue over ad spend), while actual ROI after 60% COGS and Rp2M giveaway is 60.0%.',
    cara_membaca:
      'Gunakan ROAS untuk memantau efisiensi belanja iklan harian, tetapi selalu pakai ROI dan Laba setelah HPP untuk memutuskan apakah campaign benar-benar untung.',
    cara_membaca_en:
      'Use ROAS to track ad-spend efficiency, but always rely on ROI and Post-COGS Profit to decide whether an initiative is genuinely profitable.',
    urutan: 5,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'mer',
    istilah: 'MER (Marketing Efficiency Ratio)',
    istilah_en: 'MER (Marketing Efficiency Ratio)',
    ringkasan: 'Rasio Total Revenue bulanan terhadap seluruh Total Biaya pemasaran (iklan dan non-iklan).',
    ringkasan_en: 'Ratio of Total Monthly Revenue to Total Marketing Cost (both Ads and non-Ads).',
    definisi:
      'MER mengukur efisiensi seluruh anggaran pemasaran brand di level bulanan dan dashboard. Berbeda dari ROAS Gabungan, penyebut MER mencakup seluruh biaya pemasaran (Ads entri, non-Ads entri, dan Ads Always-On). MER tidak dihitung per entri.',
    definisi_en:
      'MER measures holistic marketing efficiency at the monthly and dashboard level. Unlike Blended ROAS, the MER denominator includes all marketing spend (entry Ads, non-Ads costs, and Always-On Ads). MER is not calculated per entry.',
    rumus: 'Rev_bln ÷ TB_bln (tampil "–" bila TB_bln = 0)',
    rumus_en: 'Monthly Revenue ÷ Monthly Total Cost (displays "–" when TB = 0)',
    contoh:
      'Kasus 3 (Desember): Rp150.000.000 ÷ Rp22.000.000 = 6,82x. Kasus 4 (TB_bln = 0): tampil "–".',
    contoh_en:
      'Case 3 (December): Rp150,000,000 ÷ Rp22,000,000 = 6.82x. Case 4 (TB = 0): displays "–".',
    cara_membaca:
      'Semakin tinggi MER, semakin besar kontribusi omzet per Rupiah anggaran pemasaran. Secara matematis, SDK% selalu sama dengan MER − 1.',
    cara_membaca_en:
      'Higher MER indicates stronger revenue yield per Rupiah of total marketing spend. Mathematically, SDK% always equals MER − 1.',
    urutan: 6,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'cpa',
    istilah: 'CPA (Cost per Order)',
    istilah_en: 'CPA (Cost per Order)',
    ringkasan: 'Rata-rata Total Biaya pemasaran untuk menghasilkan satu order — bukan CAC per pelanggan baru.',
    ringkasan_en: 'Average Total Marketing Cost per order — explicitly Cost per Order, NOT CAC.',
    definisi:
      'Sesuai aturan BR-11 Nura Metrics, CPA didefinisikan sebagai Biaya per Order (Cost per Order), yaitu Total Biaya dibagi Jumlah Order. Sistem tidak memisahkan pelanggan baru vs repeat order sehingga CPA bukan CAC.',
    definisi_en:
      'Per Nura Metrics rule BR-11, CPA is defined strictly as Cost per Order (Total Cost divided by Total Orders). Because new vs. repeat customers are not separated, CPA is NOT Customer Acquisition Cost (CAC).',
    rumus: 'Total Biaya ÷ Jumlah Order (Rp0 bila TB = 0 & Order > 0; "–" bila Order = 0)',
    rumus_en: 'Total Cost ÷ Total Orders (Rp0 when TB = 0 & Orders > 0; "–" when Orders = 0)',
    contoh:
      'Kasus 1: Rp10jt ÷ 200 = Rp50.000. Kasus 2: Rp7jt ÷ 40 = Rp175.000. Kasus 3: Rp22jt ÷ 600 = Rp36.667. Kasus 4: Rp0 ÷ 320 = Rp0.',
    contoh_en:
      'Case 1: Rp10M ÷ 200 = Rp50,000. Case 2: Rp7M ÷ 40 = Rp175,000. Case 3: Rp22M ÷ 600 = Rp36,667. Case 4: Rp0 ÷ 320 = Rp0.',
    cara_membaca:
      'Semakin rendah CPA dibanding margin per order (AOV × Margin), semakin sehat unit ekonomi. Penurunan CPA dari periode sebelumnya ditampilkan hijau (positif).',
    cara_membaca_en:
      'The lower CPA is relative to contribution margin per order (AOV × Margin), the healthier unit economics are. A decrease in CPA vs. previous period shows green (positive).',
    urutan: 7,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'aov',
    istilah: 'AOV (Average Order Value)',
    istilah_en: 'AOV (Average Order Value)',
    ringkasan: 'Rata-rata nilai nominal penjualan untuk setiap satu order.',
    ringkasan_en: 'Average sales revenue generated per single order.',
    definisi:
      'AOV menunjukkan rata-rata besar transaksi pelanggan setelah diskon/voucher dan sebelum retur/cancel (BR-01). Dihitung baik pada level entri maupun rekap bulanan/dashboard.',
    definisi_en:
      'AOV represents average customer transaction value after discounts/vouchers and before returns/cancellations (BR-01). Computed at entry, monthly recap, and dashboard levels.',
    rumus: 'Revenue ÷ Jumlah Order (tampil "–" bila Order = 0)',
    rumus_en: 'Revenue ÷ Total Orders (displays "–" when Orders = 0)',
    contoh:
      'Kasus 1: Rp40jt ÷ 200 = Rp200.000. Kasus 2: Rp12jt ÷ 40 = Rp300.000. Kasus 3: Rp150jt ÷ 600 = Rp250.000. Kasus 4: Rp80jt ÷ 320 = Rp250.000.',
    contoh_en:
      'Case 1: Rp40M ÷ 200 = Rp200,000. Case 2: Rp12M ÷ 40 = Rp300,000. Case 3: Rp150M ÷ 600 = Rp250,000. Case 4: Rp80M ÷ 320 = Rp250,000.',
    cara_membaca:
      'Kenaikan AOV (misalnya lewat bundling atau upsell) memperbesar ruang margin per order sehingga biaya akuisisi (CPA) lebih mudah tertutup.',
    cara_membaca_en:
      'Raising AOV (e.g. via bundles or upsells) expands margin per order, giving more headroom to absorb acquisition costs (CPA).',
    urutan: 8,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'surplus-defisit-kotor',
    istilah: 'Surplus/Defisit Kotor (SDK & SDK%)',
    istilah_en: 'Gross Surplus/Deficit (SDK & SDK%)',
    ringkasan: 'Selisih langsung antara Revenue dan Total Biaya pemasaran sebelum memperhitungkan HPP.',
    ringkasan_en: 'Direct difference between Revenue and Total Marketing Cost before deducting COGS.',
    definisi:
      'SDK menunjukkan selisih arus kas pemasaran sebelum HPP produk. Sesuai BR-10, SDK selalu ditampilkan berdampingan dengan Laba setelah HPP agar tidak keliru dibaca sebagai laba bersih. SDK% adalah rasio SDK terhadap Total Biaya.',
    definisi_en:
      'SDK reflects direct marketing cashflow surplus before product COGS. Per BR-10, SDK is always paired side-by-side with Post-COGS Profit so it is never mistaken for net profit. SDK% expresses SDK as a percentage of Total Cost.',
    rumus: 'SDK = Revenue − TB · SDK% = SDK ÷ TB (tampil "–" bila TB = 0)',
    rumus_en: 'SDK = Revenue − TB · SDK% = SDK ÷ TB (displays "–" when TB = 0)',
    contoh:
      'Kasus 2 (Event Pameran): SDK = Rp12.000.000 − Rp7.000.000 = +Rp5.000.000 (71,4%), namun Laba setelah HPP negatif -Rp2.200.000.',
    contoh_en:
      'Case 2 (Exhibition): SDK = Rp12,000,000 − Rp7,000,000 = +Rp5,000,000 (71.4%), even though Post-COGS Profit is negative -Rp2,200,000.',
    cara_membaca:
      'Hijau bila ≥ 0 (surplus kotor), merah bila < 0 (defisit kotor). Selalu periksa Laba setelah HPP di sebelahnya sebelum menyimpulkan profitabilitas.',
    cara_membaca_en:
      'Green when ≥ 0 (gross surplus), red when < 0 (gross deficit). Always check Post-COGS Profit right next to it before judging true profitability.',
    urutan: 9,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'laba-setelah-hpp',
    istilah: 'Laba setelah HPP (LH)',
    istilah_en: 'Post-COGS Profit (LH)',
    ringkasan: 'Estimasi laba bersih pemasaran setelah mengurangi HPP (via Snapshot Margin) dan Total Biaya.',
    ringkasan_en: 'Estimated net marketing profit after accounting for COGS (via Margin Snapshot) and Total Cost.',
    definisi:
      'Laba setelah HPP mengalikan Revenue dengan Snapshot Margin brand (untuk menyisihkan porsi HPP) lalu menguranginya dengan seluruh Total Biaya pemasaran. Ini adalah indikator utama profitabilitas nyata di Nura Metrics.',
    definisi_en:
      'Post-COGS Profit multiplies Revenue by the brand Margin Snapshot (removing product COGS) and subtracts all marketing costs. It is the primary bottom-line profitability KPI in Nura Metrics.',
    rumus: 'Revenue × Margin − Total Biaya · Lintas periode: SUM(Rev × Margin) − TB',
    rumus_en: 'Revenue × Margin − Total Cost · Multi-period: SUM(Rev × Margin) − TB',
    contoh:
      'Kasus 1: Rp40jt × 40% − Rp10jt = +Rp6.000.000. Kasus 2: Rp12jt × 40% − Rp7jt = -Rp2.200.000. Kasus 3: +Rp38.000.000. Kasus 4: +Rp32.000.000.',
    contoh_en:
      'Case 1: Rp40M × 40% − Rp10M = +Rp6,000,000. Case 2: Rp12M × 40% − Rp7M = -Rp2,200,000. Case 3: +Rp38,000,000. Case 4: +Rp32,000,000.',
    cara_membaca:
      'Hijau bila ≥ Rp0 (menghasilkan kontribusi laba positif setelah HPP dan biaya marketing), merah bila < Rp0 (rugi/defisit setelah HPP).',
    cara_membaca_en:
      'Green when ≥ Rp0 (positive contribution after COGS and marketing spend), red when < Rp0 (post-COGS loss).',
    urutan: 10,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'total-biaya',
    istilah: 'Total Biaya (TB)',
    istilah_en: 'Total Cost (TB)',
    ringkasan: 'Jumlah seluruh pengeluaran pemasaran (termasuk PPN) baik kategori Ads maupun non-Ads.',
    ringkasan_en: 'Sum of all VAT-inclusive marketing expenditures across both Ads and non-Ads categories.',
    definisi:
      'Sesuai BR-02, seluruh biaya dicatat termasuk PPN (tidak dihitung terpisah). Di level entri, TB adalah jumlah seluruh baris biaya aktif entri. Di level bulanan, TB_bln = Total Biaya seluruh entri aktif pada bulan tersebut + Biaya Ads Always-On.',
    definisi_en:
      'Per BR-02, all costs are entered VAT-inclusive (no separate tax calculation). Per entry, TB is the sum of active cost rows. Monthly TB_bln equals the sum of active entry costs in that month plus Always-On Ads spend.',
    rumus: 'Entri: SUM(EntryCosts aktif) · Bulanan: TB_entri + Biaya Ads Always-On',
    rumus_en: 'Entry: SUM(active EntryCosts) · Monthly: Entries TB + Always-On Ads',
    contoh:
      'Kasus 1: Rp8jt (Ads) + Rp2jt (Giveaway) = Rp10.000.000. Kasus 3: Rp10jt + Rp7jt + Rp5jt (Always-On) = Rp22.000.000.',
    contoh_en:
      'Case 1: Rp8M (Ads) + Rp2M (Giveaway) = Rp10,000,000. Case 3: Rp10M + Rp7M + Rp5M (Always-On) = Rp22,000,000.',
    cara_membaca:
      'Dipakai sebagai penyebut untuk MER, ROI, CPA, dan SDK%. Entri dengan TB = Rp0 tetap sah disimpan dan rasio berpembagi nol ditampilkan "–".',
    cara_membaca_en:
      'Used as the denominator for MER, ROI, CPA, and SDK%. Zero-cost entries (TB = Rp0) are valid and render zero-divisor ratios as "–".',
    urutan: 11,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'biaya-ads',
    istilah: 'Biaya Ads (BA)',
    istilah_en: 'Ads Spend (BA)',
    ringkasan: 'Total pengeluaran khusus kategori bertanda Ads yang menjadi penyebut ROAS.',
    ringkasan_en: 'Total spend strictly from Ads-flagged categories used as the ROAS denominator.',
    definisi:
      'Hanya baris biaya yang kategorinya memiliki tanda is_ads = TRUE (seperti iklan Meta/TikTok/Shopee/Google Ads) yang masuk Biaya Ads. Di level bulanan, Biaya Ads Always-On selalu dijumlahkan ke BA_bln.',
    definisi_en:
      'Only cost line items whose category carries is_ads = TRUE (e.g. Meta/TikTok/Shopee/Google Ads) count toward Ads Spend. At the monthly level, Always-On Ads Spend is always added into monthly BA_bln.',
    rumus: 'Entri: SUM(EntryCosts dengan is_ads = TRUE) · Bulanan: BA_entri + AO',
    rumus_en: 'Entry: SUM(EntryCosts where is_ads = TRUE) · Monthly: Entries BA + Always-On',
    contoh:
      'Kasus 1: BA = Rp8.000.000 (Giveaway Rp2jt tidak masuk BA). Kasus 2: BA = Rp0. Kasus 3: Rp8jt + Rp5jt = Rp13.000.000.',
    contoh_en:
      'Case 1: BA = Rp8,000,000 (Rp2M giveaway excluded). Case 2: BA = Rp0. Case 3: Rp8M + Rp5M = Rp13,000,000.',
    cara_membaca:
      'Bila BA = Rp0, ROAS dan Break-even ROAS ditampilkan "–" (tidak pernah dibagi nol atau ditampilkan 0x) dan indikator ROAS menjadi netral.',
    cara_membaca_en:
      'When BA = Rp0, ROAS and Break-even ROAS display as "–" (never 0x or Infinity) and the ROAS status stays neutral.',
    urutan: 12,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'biaya-ads-always-on',
    istilah: 'Biaya Ads Always-On (AO)',
    istilah_en: 'Always-On Ads Spend (AO)',
    ringkasan: 'Biaya iklan rutin bulanan di luar entri campaign/event tertentu.',
    ringkasan_en: 'Recurring baseline monthly advertising spend outside specific campaign or event entries.',
    definisi:
      'Dicatat satu kali per brand per bulan pada halaman Rekap Bulanan (default Rp0). Sesuai BR-09, Biaya Ads Always-On selalu masuk ke Total Biaya Bulanan (TB_bln) sekaligus Biaya Ads Bulanan (BA_bln).',
    definisi_en:
      'Logged once per brand per month on the Monthly Recap page (defaults to Rp0). Per BR-09, Always-On Ads Spend is automatically included in both Monthly Total Cost (TB_bln) and Monthly Ads Spend (BA_bln).',
    rumus: 'TB_bln = TB_entri + AO · BA_bln = BA_entri + AO',
    rumus_en: 'Monthly TB = Entries TB + AO · Monthly BA = Entries BA + AO',
    contoh:
      'Kasus 3 (Desember): Entri menyumbang BA Rp8.000.000 + AO Rp5.000.000 → BA_bln Rp13.000.000 dan muncul sebagai pos tersendiri di grafik Komposisi Biaya.',
    contoh_en:
      'Case 3 (December): Entries contribute Rp8,000,000 BA + Rp5,000,000 AO → Rp13,000,000 monthly BA, shown as its own slice in Cost Composition.',
    cara_membaca:
      'Pastikan biaya iklan yang sudah dicatat di dalam entri campaign tidak ditulis ulang di kolom Always-On agar tidak terjadi penghitungan ganda.',
    cara_membaca_en:
      'Ensure ad spend already logged inside a campaign entry is not duplicated in Always-On Ads to avoid double-counting.',
    urutan: 13,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'margin-hpp',
    istilah: 'Margin (HPP)',
    istilah_en: 'Brand Margin (COGS)',
    ringkasan: 'Persentase margin kotor tetap per brand sebelum biaya pemasaran (estimasi HPP = 100% − Margin).',
    ringkasan_en: 'Fixed gross margin percentage per brand before marketing spend (estimated COGS = 100% − Margin).',
    definisi:
      'Setiap brand menyimpan satu nilai margin tetap (desimal 0 < margin ≤ 1, misalnya 0,40 untuk 40%) di master Brand. Nilai ini merepresentasikan sisa pendapatan setelah HPP produk (1 − Margin) untuk menutup biaya pemasaran dan membentuk laba.',
    definisi_en:
      'Each brand defines a fixed margin (decimal 0 < margin ≤ 1, e.g. 0.40 for 40%) in Brand Management. It represents the revenue share left after product COGS (1 − Margin) to cover marketing costs and generate profit.',
    rumus: 'Gross Profit = Revenue × Margin · Estimasi HPP = Revenue × (1 − Margin)',
    rumus_en: 'Gross Profit = Revenue × Margin · Estimated COGS = Revenue × (1 − Margin)',
    contoh:
      'Brand Nusantara memiliki Margin 40% (estimasi HPP 60%). Pada Revenue Rp150.000.000, Gross Profit sebelum marketing adalah Rp60.000.000.',
    contoh_en:
      'Brand Nusantara has a 40% Margin (60% estimated COGS). On Rp150,000,000 revenue, Gross Profit before marketing is Rp60,000,000.',
    cara_membaca:
      'Perubahan margin di master Brand hanya berlaku untuk entri dan rekap baru setelah perubahan — tidak mengubah data historis.',
    cara_membaca_en:
      'Updating a brand’s margin applies only to newly created entries and recaps — historical records remain untouched.',
    urutan: 14,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'entri',
    istilah: 'Entri (Campaign & Event)',
    istilah_en: 'Entry (Campaign & Event)',
    ringkasan: 'Catatan satu kegiatan pemasaran per brand (Campaign, Event Pameran, atau Event Bulanan).',
    ringkasan_en: 'A single marketing activity record per brand (Campaign, Exhibition Event, or Monthly Event).',
    definisi:
      'Setiap entri mencatat brand, tipe, nama, tujuan, rentang tanggal pelaksanaan, revenue, jumlah order, serta daftar baris biaya dinamis (EntryCosts). Entri dikelompokkan ke bulan rekap berdasarkan tanggal_mulai.',
    definisi_en:
      'Each entry captures brand, type, name, goals, execution date range, revenue, orders, and dynamic cost rows (EntryCosts). Entries are bucketed into a monthly recap by their start date (tanggal_mulai).',
    rumus: 'Bulan Rekap = YYYY-MM dari tanggal_mulai',
    rumus_en: 'Recap Month = YYYY-MM derived from start date',
    contoh:
      'Campaign Payday Sale 12–14 Des 2026 masuk ke rekap bulan 2026-12. Entri tanpa baris biaya (TB = Rp0) tetap dapat disimpan.',
    contoh_en:
      'Campaign Payday Sale Dec 12–14, 2026 belongs to the 2026-12 recap month. Zero-cost entries (TB = Rp0) are permitted.',
    cara_membaca:
      'Gunakan halaman Detail Entri untuk meninjau kinerja unit per kegiatan. Penghapusan bersifat lunak (soft delete) agar riwayat tetap aman di spreadsheet.',
    cara_membaca_en:
      'Use the Entry Detail page to evaluate individual campaign performance. Deletion is soft-delete so audit history stays recoverable in Google Sheets.',
    urutan: 15,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'rekap-bulanan',
    istilah: 'Rekap Bulanan',
    istilah_en: 'Monthly Recap',
    ringkasan: 'Catatan resmi Total Revenue, Total Order, dan Biaya Ads Always-On per brand setiap bulan.',
    ringkasan_en: 'Authoritative monthly log of Total Revenue, Total Orders, and Always-On Ads per brand.',
    definisi:
      'Setiap kombinasi aktif (Brand, Bulan) hanya boleh memiliki satu Rekap Bulanan (MON-03). Total Revenue mencakup seluruh omzet brand bulan itu (termasuk di luar campaign — BR-08), sehingga omzet entri tidak ditambahkan lagi di atasnya.',
    definisi_en:
      'Each active (Brand, Month) pair may have at most one Monthly Recap (MON-03). Total Revenue includes all brand sales for that month (including non-campaign sales — BR-08), so entry revenues are never added on top.',
    rumus: 'Unik per (brand_id, bulan) aktif · Peringatan MON-04 bila SUM(Rev_entri) > Rev_bln',
    rumus_en: 'Unique per active (brand_id, month) · MON-04 warning if SUM(entry Rev) > Monthly Rev',
    contoh:
      'Kasus 4: Bulan tanpa campaign tetap dapat menyimpan Rekap Bulanan (Rev Rp80jt, Order 320, AO Rp0) dan tetap dihitung di Dashboard.',
    contoh_en:
      'Case 4: A month without campaigns can still log a Monthly Recap (Rev Rp80M, 320 orders, Rp0 AO) and remain included on the Dashboard.',
    cara_membaca:
      'Bulan tanpa Rekap Bulanan tidak dihitung sebagai nol pada Dashboard melainkan dilewati dengan banner peringatan agar rata-rata tidak terdistorsi.',
    cara_membaca_en:
      'Months missing a Monthly Recap are excluded from Dashboard totals with a warning banner rather than treated as zero.',
    urutan: 16,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'tujuan-campaign',
    istilah: 'Tujuan Campaign',
    istilah_en: 'Campaign Goals',
    ringkasan: 'Sasaran utama entri (Closing/Penjualan, Engagement, Followers, Viral/Awareness) yang mengatur indikator BR-14.',
    ringkasan_en: 'Primary objectives (Closing/Sales, Engagement, Followers, Viral/Awareness) governing BR-14 indicators.',
    definisi:
      'Setiap entri wajib memilih minimal satu tujuan. Tujuan menentukan apakah indikator warna hijau/merah diterapkan pada entri tersebut sesuai aturan BR-14.',
    definisi_en:
      'Every entry requires at least one goal. Goals determine whether green/red break-even status colors apply to that entry under rule BR-14.',
    rumus: 'Indikator warna aktif HANYA jika Tujuan mencakup CLOSING dan BA > 0',
    rumus_en: 'Color indicator applies ONLY when Goals include CLOSING and Ads Spend > 0',
    contoh:
      'Kampanye Awareness (Viral + Followers) dengan LH negatif tetap berindikator Netral (abu-abu), sedangkan Payday Sale (Closing) dengan ROAS 5,00x ≥ BE-ROAS 3,13x berindikator Hijau.',
    contoh_en:
      'An Awareness campaign (Viral + Followers) with negative LH keeps a Neutral (grey) indicator, whereas a Closing campaign with ROAS 5.00x ≥ BE-ROAS 3.13x shows Green.',
    cara_membaca:
      'Aturan ini mencegah kampanye branding/awareness dinilai "merah/gagal" hanya karena tidak ditargetkan untuk penjualan langsung.',
    cara_membaca_en:
      'This rule prevents brand-awareness initiatives from being flagged red simply because they were not optimized for immediate direct sales.',
    urutan: 17,
    tampil_publik: true,
    aktif: true,
  },
  {
    slug: 'snapshot-margin',
    istilah: 'Snapshot Margin',
    istilah_en: 'Margin Snapshot',
    ringkasan: 'Salinan persentase margin brand yang dikunci saat entri atau rekap bulanan dibuat (BR-03).',
    ringkasan_en: 'Frozen copy of a brand’s margin captured when an entry or monthly recap is created (BR-03).',
    definisi:
      'Saat entri atau rekap bulanan dibuat, sistem menyalin Brands.margin ke kolom margin_snapshot. Perubahan margin di master Brand pada masa depan tidak akan mengubah histori perhitungan lama.',
    definisi_en:
      'When creating an entry or monthly recap, the system copies Brands.margin into margin_snapshot. Future master Brand margin updates never mutate historical calculations.',
    rumus: 'margin_snapshot = Brands.margin (saat dibuat; berubah hanya jika brand entri diganti saat edit)',
    rumus_en: 'margin_snapshot = Brands.margin (at creation; updates only if entry brand is changed on edit)',
    contoh:
      'Entri dibuat saat Brand Nusantara bermargin 40%. Bila margin dinaikkan menjadi 55% bulan depan, entri lama tetap dihitung dengan 40%.',
    contoh_en:
      'An entry created while Brand Nusantara had a 40% margin continues using 40% even if the brand margin changes to 55% next month.',
    cara_membaca:
      'Menjamin integritas audit laporan keuangan historis lintas kuartal dan tahun meskipun struktur HPP produk berubah.',
    cara_membaca_en:
      'Guarantees historical financial audit integrity across quarters and years even when product COGS structures evolve.',
    urutan: 18,
    tampil_publik: true,
    aktif: true,
  },
] as const;
