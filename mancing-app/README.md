# Mancing Bareng (aplikasi mandiri)

Game memancing TikTok LIVE tanpa akun web dan tanpa VPS.

```
npm install      # sekali saja
npm start        # jalankan untuk mencoba
npm run build    # hasil: dist/MancingBareng.exe
```

Logika game diambil dari proyek induk (`../lib`, `../public`) lewat `sync.mjs`; ubah di sana, bukan di `app/`.
Data pengguna: `%APPDATA%\Mancing Bareng\data` (cadangan harian di subfolder `cadangan`).

## Hujan rezeki dan ikan bos

Like dari semua penonton digabung. Hujan rezeki menaikkan peluang ikan Langka ke atas selama beberapa detik; ikan bos datang berkala dan ditarik bareng dengan like. Target, lama, dan jadwalnya diatur di halaman kontrol (0 = mati). Kalau ikan bos tertangkap, tiap pemain yang ikut (di kolam atau antre) dapat poin dan 3 lemparan gratis, dan penyumbang like terbanyak memakai mahkota 👑 sampai ikan bos berikutnya tertangkap. Mahkota tidak disimpan: hilang kalau aplikasi ditutup.

## Map (biome)

Cuaca rezeki mengikuti map (hujan, badai rimba, air pasang, badai salju); efeknya ke peluang ikan sama. Empat map dirotasi: 🌾 Kolam Desa → 🌴 Sungai Rimba → 🏝️ Laut Tropis → ❄️ Perairan Kutub → kembali ke awal. Tiap map punya ikan dan ikan bos sendiri, dan makin jauh poinnya makin besar (×1, ×1,25, ×1,5, ×2). Pindah map terjadi saat like bersama mencapai target; progresnya tersimpan.

## Angka otomatis, lomba, dan sultan

Dengan angka otomatis, target like (join, lemparan, hujan, bos, pindah map) dihitung dari like 3 menit terakhir. Lomba ikan terberat muncul berkala (juara 1–3 dapat 500/300/150 poin), dan papan sultan menampilkan tiga pemberi gift terbanyak. Kalau data TikTok berhenti masuk, aplikasi menyambung ulang sendiri.

## Follow, share, dan gift

Follow (sekali per orang) dan share (tiap 10 menit) memberi lemparan gratis; yang belum ikut langsung bergabung. Diamond tiap orang ditabung: 100 memicu hujan rezeki, 500 memanggil ikan bos. Semua angkanya bisa diubah di aturan main (0 = mati).

## Kalau like tidak masuk

Di bawah status sambungan ada hitungan data yang diterima dari TikTok. Riwayatnya dicatat di `sambungan.log` pada folder data.
