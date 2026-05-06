# Patch Studio TikTok Link Quality Checker - Web Version

Website ini adalah versi web dari extension TikTok Link Quality Checker dengan tema **Patch Studio**.

## Fitur

- Paste link TikTok
- Ambil metadata author, handle, region, caption, dan tanggal posting
- Hitung engagement rate dari views, likes, comments, dan shares
- Cek stream **Source Quality**
- Cek stream **Mobile Version**
- Tampilkan quality, FPS, resolusi, dan size jika metadata stream bisa dibaca
- Activity log ala terminal
- Backend kecil untuk menghindari CORS browser

## Struktur

```text
patch-studio-tiktok-checker-web/
├── index.html
├── style.css
├── app.js
├── server.js
├── package.json
├── vercel.json
├── api/
│   └── analyze.js
└── lib/
    └── tiktok.js
```

## Cara jalanin lokal

Pastikan Node.js versi 18 ke atas sudah terinstall.

```bash
npm start
```

Lalu buka:

```text
http://localhost:3000
```

## Deploy ke Vercel

1. Upload folder ini ke GitHub.
2. Import project di Vercel.
3. Deploy.
4. Website akan langsung memakai endpoint `/api/analyze`.

Atau pakai Vercel CLI:

```bash
npm i -g vercel
vercel
vercel --prod
```

## Catatan

Website ini fokus untuk **cek kualitas link TikTok**, bukan downloader. Data TikTok diambil melalui endpoint analyzer pihak ketiga. Kalau endpoint tersebut berubah, diblokir, atau sedang down, proses analisis bisa gagal walaupun kode website tetap benar.
