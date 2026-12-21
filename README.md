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

## Cara pakai

- **Klik kanan gambar** di web mana pun → **Cari sauce** → pilih engine,
  atau **Cari di semua** untuk membuka engine default sekaligus.
- **Klik ikon SauceLens** untuk popup:
  - tempel URL gambar publik, centang engine, klik **Cari sauce**; atau
  - upload / seret & letakkan / paste (Ctrl+V) gambar sekali, centang
    engine, klik **Cari sauce** — gambarnya **langsung di-upload**
    SauceLens ke engine terpilih dan tab hasilnya dibuka, tanpa tempel
    ulang. Status tiap engine tampil di halaman pencarian.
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
  | SauceNAO | Ya | Form web tanpa key; API key opsional untuk hasil di halaman |
  | Yandex Images | Ya | Upload lalu buka hasil `cbir_id` |
  | Google Lens | Ya | Upload lalu buka hasil Lens (SafeSearch tetap berlaku) |
  | IQDB | Ya | Hasil dibuka sebagai tab |
  | ascii2d | Ya, dengan cadangan | Butuh token dari homepage; kalau kena Cloudflare, tombol cadangan meng-upload lewat form (gambar sudah terlampir) |
  | TinEye | Ya, dengan cadangan | Kalau kena anti-bot, tombol cadangan meng-upload lewat form |
  | trace.moe | Ya | API resmi, hasil tampil di halaman pencarian |
  | Bing Visual | Belum | Endpoint upload-nya tidak terbukti bisa dipakai extension (menjawab 404/halaman generik saat diuji); SauceLens membuka Bing Images dan kamu tempel manual di sana |

  Sebagian endpoint upload di atas tidak resmi dan bisa berubah atau
  menampilkan captcha/anti-bot sewaktu-waktu. Kalau upload langsung
  gagal, halaman pencarian menampilkan sebabnya dan tombol cadangan —
  gambarnya sudah terlampir di tombol itu, jadi tetap tidak perlu
  tempel ulang (kecuali Bing).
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
- Permission extension hanya `contextMenus` dan `storage`, plus akses
  jaringan ke domain engine yang di-upload langsung (`api.trace.moe`,
  `saucenao.com`, `yandex.com`, `lens.google.com`, `www.google.com`,
  `iqdb.org`, `ascii2d.net`, `tineye.com`).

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
