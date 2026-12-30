# Manual PUBG Overlay

Overlay OBS dan panel skor manual untuk turnamen PUBG Mobile. Skor diisi operator, tidak terhubung ke game.

![Panel admin: skor tim, preview siaran, dan semua overlay dalam satu layar](docs/preview/panel-admin.png)

## Preview

Tim dan skor di gambar ini hanya contoh.

| Leaderboard | Pop-up eliminasi |
|:-:|:-:|
| <img src="docs/preview/leaderboard.png" alt="Overlay leaderboard" width="360"> | <img src="docs/preview/eliminasi.png" alt="Pop-up tim tereliminasi" width="360"> |

| Postgame | Recap |
|:-:|:-:|
| <img src="docs/preview/postgame.png" alt="Overlay klasemen setelah match"> | <img src="docs/preview/recap.png" alt="Overlay rekap per ronde"> |

**Riwayat match**

![Riwayat match dengan poin tiap tim](docs/preview/riwayat.png)

## Menjalankan

Butuh [Node.js](https://nodejs.org) 22.18 atau lebih baru. Klik dua kali `start.bat`, atau:

```bash
npm install
npm run build
npm start
```

Panel admin: <http://127.0.0.1:4500/admin>. Jangan tutup jendela terminalnya selama siaran.

## Alur event

1. **Tim**: isi atau tempel daftar tim, lalu simpan.
2. **Overlay**: salin URL ke Browser Source OBS (1920 × 1080).
3. **Panel Admin**: semua dalam satu layar, dengan preview. Mulai match, isi kill dan pemain hidup, pilih adegan yang tampil, lalu akhiri. Ronde tersimpan otomatis.
4. **Riwayat**: lihat atau koreksi hasil tiap ronde. Event lama tersimpan saat event baru dimulai.
5. **Pengaturan**: nama event dan aturan poin.

Tab **Match** berisi kontrol skor yang sama dengan tampilan lebih besar.

| Overlay | URL |
|:--|:--|
| Leaderboard | `/overlay/leaderboard` |
| Top 4 | `/overlay/top4` |
| Pop-up eliminasi | `/overlay/elimination` |
| WWCD | `/overlay/wwcd` |
| Postgame | `/overlay/postgame`, `?mode=series` untuk total |
| Recap | `/overlay/recap`, `?mode=r1` atau `?mode=totals` |

Poin dihitung otomatis. Bawaannya 1 per kill, ditambah 10/6/5/4/3/2/1/1 untuk peringkat 1 sampai 8, dan bisa diubah di tab Pengaturan.

## Excel

File yang dipakai berformat `.xlsx`.

- **Tim**: ekspor dan impor daftar tim. Kolomnya `Slot` dan `Nama Tim`.
- **Riwayat**: ekspor klasemen dan semua ronde, atau impor hasil match. Satu sheet berarti satu ronde, dengan kolom `Slot`, `Tim`, `Tempat`, dan `Kill`. Sheet dengan nama ronde yang sudah ada akan menimpa ronde itu.

Poin tidak dibaca dari file, selalu dihitung dari aturan poin.

## Data dan gambar

Semua data ada di folder `data/` dan tidak masuk Git. Kalau aplikasi mati di tengah match, skor kembali saat dijalankan lagi.

- `data/images/postgame-bg.jpg`: background postgame, recap, dan WWCD
- `data/images/characters/char1.png` sampai `char5.png`: karakter di layar WWCD

Tanpa gambar itu, overlay tetap jalan dengan background polos.

## Pengaturan

`PORT` (bawaan 4500) dan `HOST` (bawaan 127.0.0.1). Panel admin tidak memakai login, jadi ubah `HOST` hanya di jaringan yang kamu percaya.

## Pengembangan

`npm run dev`, `npm test`, `npm run typecheck`
