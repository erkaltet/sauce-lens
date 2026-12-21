# SauceLens

Extension Chrome untuk mencari sumber (*sauce*) gambar pakai banyak engine
sekaligus — seperti Google Lens, tapi tidak bergantung pada satu engine.
Berguna saat Lens kena SafeSearch atau hasil satu engine kosong.

Engine yang didukung: **SauceNAO, Yandex Images, Bing Visual, TinEye,
IQDB, ascii2d, trace.moe, Google Lens**.

## Cara install

1. Unduh file `sauce-lens-vX.Y.Z.zip` dari halaman **Releases** repo ini.
2. Extract zip-nya ke folder mana pun (jangan dihapus setelah install).
3. Buka `chrome://extensions` di Chrome.
4. Nyalakan **Developer mode** (kanan atas).
5. Klik **Load unpacked**, pilih folder hasil extract tadi
   (folder yang berisi `manifest.json`).
6. Ikon SauceLens muncul di toolbar. Selesai.

Untuk update: unduh zip versi baru, extract menimpa folder lama,
lalu klik tombol reload di `chrome://extensions`.

**Update dari v0.1.0/v0.2.0 ke v0.2.1:** versi ini mengubah izin
jaringan. Engine form (SauceNAO, IQDB, TinEye, Google Lens) tidak lagi
butuh izin host sama sekali. Yandex, ascii2d, trace.moe, dan API
SauceNAO meminta izin akses ke domainnya saat kamu klik **Cari sauce**
di popup — klik **Allow/Izinkan** pada prompt Chrome yang muncul.
Kalau prompt-nya terlewat atau ditolak, halaman pencarian menampilkan
tombol **Izinkan akses … & coba lagi** di baris engine tersebut, atau
atur manual: `chrome://extensions` → SauceLens → **Details** →
**Site access** → izinkan domain engine itu.

## Cara pakai

- **Klik kanan gambar** di web mana pun → **Cari sauce** → pilih engine,
  atau **Cari di semua** untuk membuka engine default sekaligus.
- **Klik ikon SauceLens** untuk popup:
  - tempel URL gambar publik, centang engine, klik **Cari sauce**; atau
  - upload / seret & letakkan / paste (Ctrl+V) gambar sekali, centang
    engine, klik **Cari sauce** — halaman pencarian terbuka dengan
    gambar **sudah terlampir** di tombol upload tiap engine. Klik
    tombolnya (atau tombol upload semua) dan tab hasil engine itu
    terbuka, tanpa tempel ulang. Yandex/trace.moe langsung jalan
    setelah izin aksesnya diberikan.
- **Pengaturan** (klik kanan ikon → Options, atau tombol di popup):
  API key SauceNAO, engine default, dan buka tab di background atau tidak.

## Batasan yang perlu diketahui

- **Google Lens tetap ikut aturan Google.** Kalau akun/jaringanmu kena
  SafeSearch, hasil Lens tetap terfilter. SauceLens tidak membypass itu —
  gunanya adalah engine lain tetap jalan.
- **Search-by-URL butuh URL gambar publik** (http/https yang bisa dibuka
  server engine). Gambar dari situs yang mengunci gambarnya (blob:, butuh
  login, hotlink protection) bisa gagal di sebagian engine; upload file-nya
  lewat popup sebagai gantinya.
- **Upload file/paste langsung** per engine:

  | Engine | Upload langsung | Catatan |
  | --- | --- | --- |
  | SauceNAO | Ya, form | Tombol upload form web tanpa key; API key opsional untuk hasil di halaman |
  | Yandex Images | Ya, izin akses | Upload via fetch lalu buka hasil `cbir_id`; butuh izin akses yandex.com |
  | Google Lens | Ya, form | Tombol upload form, hasil Lens dibuka (SafeSearch tetap berlaku) |
  | IQDB | Ya, form | Tombol upload form, hasil dibuka sebagai tab |
  | ascii2d | Ya, izin akses + form | Butuh izin ascii2d.net untuk mengambil token, lalu tombol upload form (gambar sudah terlampir); kalau kena Cloudflare, buka ascii2d sekali lalu coba lagi |
  | TinEye | Ya, form | Tombol upload form; anti-bot bisa diselesaikan di tab hasil |
  | trace.moe | Ya, izin akses | API resmi, hasil tampil di halaman pencarian |
  | Bing Visual | Belum | Endpoint upload-nya tidak terbukti bisa dipakai extension (menjawab 404/halaman generik saat diuji); SauceLens membuka Bing Images dan kamu tempel manual di sana |

  Sebagian endpoint upload di atas tidak resmi dan bisa berubah atau
  menampilkan captcha/anti-bot sewaktu-waktu. Engine form tidak butuh
  izin host; engine fetch (Yandex/ascii2d/trace.moe/API SauceNAO)
  meminta izin akses domainnya saat klik Cari, dan halaman pencarian
  menampilkan sebab + tombol izinkan & coba lagi bila izin belum ada.
  Gambar tetap terlampir di tombol upload, jadi tidak perlu tempel
  ulang (kecuali Bing).
- **Bing Visual** kadang menjawab "Can't use this link" untuk URL tertentu;
  itu dari sisi Bing. Coba engine lain atau upload manual di Bing Images.
- **ascii2d dan SauceNAO** kadang menampilkan pemeriksaan anti-bot
  (Cloudflare) di tab hasil; selesaikan sekali di tab itu, lalu pencarian
  berikutnya biasanya lancar.
- Hasil API (trace.moe/SauceNAO) ditampilkan di popup dengan persentase
  kemiripan. Di atas ~80% biasanya benar; 60–80% cek lagi; di bawah itu
  anggap meleset.

## Privasi

- SauceLens tidak punya server sendiri dan tidak mengumpulkan data.
- URL gambar atau file yang kamu cari **dikirim ke engine yang kamu pilih**
  (itu cara reverse image search bekerja). Jangan cari gambar pribadi
  yang tidak ingin kamu kirim ke layanan tersebut.
- API key SauceNAO disimpan hanya di `chrome.storage.local` browser ini.
- Permission extension hanya `contextMenus` dan `storage`. Akses
  jaringan bersifat opsional dan hanya diminta untuk engine fetch
  yang kamu pilih (`api.trace.moe`, `saucenao.com`, `yandex.com`,
  `ascii2d.net`); engine form tidak butuh izin host.

## Pengembangan

```
extension/   isi extension (yang di-zip untuk Release)
test/        unit test node (URL builder, manifest, service worker)
tools/       script pembuat ikon
```

Jalankan tes:

```bash
node --test test/*.test.mjs
```

Rilis dibuat otomatis oleh GitHub Actions setiap push tag `v*`:
workflow men-zip folder `extension/` dan membuat GitHub Release
dengan zip tersebut sebagai asset.
