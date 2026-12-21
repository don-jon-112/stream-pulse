# Shelter Meong (aplikasi mandiri)

Game adopsi kucing TikTok LIVE tanpa akun web dan tanpa VPS.

```
npm install      # sekali saja
npm start        # jalankan untuk mencoba
npm run build    # hasil: dist/ShelterMeong.exe
```

Logika game dan semua gambar render Blender diambil dari proyek induk (`../lib`, `../public`) lewat `sync.mjs`; ubah di sana, bukan di `app/`.
Data pengguna: `%APPDATA%\Shelter Meong\data` (`shelter.json`, cadangan harian di `cadangan`, catatan wawancara `shelter-wawancara.jsonl`).

## Cara main (untuk penonton)

- `!adopsi` masuk antrean. Saat dipanggil, satu kucing bintang tampil dengan pertanyaan khusus; jawab lewat chat.
- Jawaban yang pas dengan sifat kucing menambah skor. Kalau belum layak, kucing yang sama menunggu di giliran berikutnya.
- `!makan` dan `!main` menaikkan level kucing milik sendiri.
- Like semua penonton mengisi mangkuk bersama; kalau penuh, giliran berikutnya mendapat kucing Epic atau Legendary.
- `!kucingku`, `!pencapaian`, `!judul`, `!semangat`.

## Memakai

1. Buka aplikasi, isi username TikTok, klik **Simpan & sambungkan**.
2. Klik **Buka game**. Di OBS / TikTok LIVE Studio tambah **Window Capture** ke jendela *Shelter Meong - Game* (atau pakai URL-nya sebagai Browser Source 1080 × 1920).
3. Untuk mencoba tanpa live, pakai bagian **Coba tanpa live**.

## Penilai jawaban

Di bagian **Penilai jawaban** isi model Ollama lokal dan/atau kunci API Anthropic (disimpan di `penilai.json` pada folder data). Tanpa itu, jawaban dinilai dengan aturan kata kunci. Buka ulang aplikasi setelah mengubahnya.

## Port

Server lokal memakai port 3778 (ubah dengan variabel lingkungan `SHELTER_PORT`), sehingga bisa jalan bersamaan dengan Mancing Bareng (3777).
