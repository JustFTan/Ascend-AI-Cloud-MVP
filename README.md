# Ascend AI Cloud: MVP

**Live demo:** https://justftan.github.io/Ascend-AI-Cloud-MVP/

MVP untuk venture **Ascend AI Cluster Cloud Service**, hasil **Step 3: Validate New Ventures** dalam *Huawei Digital Transformation Roadmap* (kerangka David L. Rogers, *The Digital Transformation Roadmap*).

Dibuat oleh **Justin Fairman Tan** (201012520008).

> Konsep usulan penulis untuk tugas akademik. Bukan produk, harga, atau situs resmi Huawei. Semua klaster, harga, training, dan hasil model adalah **simulasi** di browser. Ascend, CANN, MindSpore, dan Pangu adalah teknologi milik Huawei.

## Masalah yang diuji

Dari Step 2: enterprise sulit memperoleh komputasi AI skala besar yang andal, karena pasokan GPU impor dibatasi kontrol ekspor, membangun klaster sendiri mahal, dan data harus tetap di dalam negeri. Pasar AI IaaS Tiongkok tumbuh 122,4% pada H1 2025 dan diproyeksikan mendekati CNY 150 miliar pada 2029 ([IDC, Okt 2025](https://www.idc.com/?p=104376)).

## Isi MVP

| Halaman | Fungsi |
| --- | --- |
| `index.html` | Halaman utama: masalah, cara kerja 5 langkah, kalkulator biaya, asumsi dan kriteria lulus pilot, formulir minat pilot |
| `app.html` | Konsol 5 langkah yang berfungsi: daftar dan verifikasi, pilih klaster dengan estimasi biaya dan batas anggaran, training dengan kurva loss langsung, checkpoint dan simulasi gangguan node (pemulihan otomatis), deploy menjadi endpoint API yang bisa dipanggil, monitor tagihan dan peringatan |
| `validasi.html` | Dashboard validasi: funnel lima langkah, waktu dan kejelasan tiap langkah, kesediaan membayar, harga wajar, status tiga asumsi, ekspor CSV |

### Tiga asumsi yang divalidasi

1. Enterprise lebih memilih klaster di cloud daripada membangun sendiri.
2. Dukungan PyTorch cukup untuk memindahkan pekerjaan yang ada.
3. Pelanggan bersedia membayar per jam kartu.

Kriteria lulus pilot functional MVP (Maret 2027): minimal 3 pelanggan bersedia membayar, utilisasi klaster ≥ 60%, pemulihan otomatis job training < 30 menit.

## Cara memakai untuk sesi validasi

1. Buka **Konsol**, klik **Mulai sesi validasi**, isi nama samaran peserta.
2. Biarkan peserta menjalankan lima langkah sendiri. Waktu tiap langkah tercatat otomatis.
3. Di tiap langkah, klik **Catat umpan balik langkah ini** (kejelasan 1–5, selesai tanpa bantuan, catatan).
4. Di langkah Monitor, klik **Akhiri sesi validasi** dan isi kesediaan membayar, harga wajar, dan minat pilot.
5. Buka **Dashboard validasi** untuk melihat hasil, lalu **Ekspor sesi (CSV)** untuk laporan.

Tombol **Muat data contoh** di dashboard menampilkan 10 sesi simulasi untuk presentasi. Data contoh selalu diberi label dan bisa dihapus.

Tidak ada server: semua data tersimpan di `localStorage` browser yang dipakai.

## Teknologi

HTML, CSS, dan JavaScript murni, tanpa build step dan tanpa dependensi. Font: IBM Plex Sans dan IBM Plex Mono (Google Fonts).

## Deploy

- **GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
- **Vercel:** Import repository ini, framework preset *Other*, tanpa build command, output directory `.` (root).
