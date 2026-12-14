# Mancing Bareng (aplikasi mandiri)

Game memancing TikTok LIVE tanpa akun web dan tanpa VPS.

```
npm install      # sekali saja
npm start        # jalankan untuk mencoba
npm run build    # hasil: dist/MancingBareng.exe
```

Logika game diambil dari proyek induk (`../lib`, `../public`) lewat `sync.mjs`; ubah di sana, bukan di `app/`.
Data pengguna: `%APPDATA%\Mancing Bareng\data` (cadangan harian di subfolder `cadangan`).
