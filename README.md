# Stickman Arena

Game fighting 2D berbasis HTML, CSS, JavaScript, dan HTML Canvas. Tanpa library dan tanpa file aset (suara dibuat lewat WebAudio).

## Menjalankan
1. Ekstrak ZIP.
2. Buka `index.html` di browser (atau pakai Live Server di VS Code).
3. Masukkan nama panggilan, pilih mode pertandingan, lalu tekan **Masuk & Mulai**.

Mode CPU dan lokal dapat dimainkan offline. Mode online memerlukan server di bagian Multiplayer online. Tidak perlu akun atau password.

## Multiplayer online
Mode online memerlukan server WebSocket Node.js yang berjalan terpisah dari hosting halaman statis.

### Menjalankan lokal
1. Jalankan `npm install` dari folder `server/`.
2. Jalankan `npm start` dari folder `server/`.
3. Buka game menggunakan Live Server (`http://localhost:5500`) di dua browser/perangkat pada jaringan yang dapat mengakses server.
4. Di `js/online-config.js`, atur `window.STICKMAN_ONLINE_SERVER` ke alamat server. Untuk perangkat lain di jaringan lokal, gunakan alamat IP komputer yang menjalankan server.
5. Atur `ALLOWED_ORIGINS` di server agar mencakup alamat origin halaman game yang dipakai.

Pemain pertama memilih **Buat room** dan membagikan kode yang muncul. Pemain kedua memilih **Gabung dengan kode**.

Untuk hosting publik dengan Fly.io:
1. Ubah nilai `app` di `server/fly.toml` menjadi nama aplikasi unik, lalu pasang dan login ke `flyctl`.
2. Dari folder `server/`, jalankan `fly launch --no-deploy`, lalu `fly secrets set ALLOWED_ORIGINS=https://nama-game.netlify.app` (ganti dengan origin frontend; tanpa path atau garis miring di akhir).
3. Jalankan `fly deploy`, lalu cek `https://NAMA-APP.fly.dev/health`.
4. Ganti `window.STICKMAN_ONLINE_SERVER` di `js/online-config.js` dengan `https://NAMA-APP.fly.dev`, lalu deploy ulang frontend.

Konfigurasi menjaga satu mesin tetap aktif agar room di memori tetap tersedia; penggunaan mesin Fly.io dapat dikenai biaya. Gunakan URL backend `https://`; game akan menyambung lewat WebSocket aman (`wss://`). Sinkronisasi ini ditujukan untuk pertandingan santai; koneksi berlatensi tinggi dapat terasa lambat.

## Mode
- Solo vs CPU (mudah)
- Solo vs CPU (sulit)
- 2 pemain lokal (keyboard atau kontrol sentuh)
- 2 pemain online melalui room code

Pertandingan best of 3 ronde, 60 detik per ronde.

## Kontrol
| Aksi | Player 1 | Player 2 |
|------|----------|----------|
| Gerak | `A` `D` | `←` `→` |
| Lompat | `W` | `↑` |
| Pukul | `J` | `L` |
| Tendang | `K` | `;` |
| Jurus spesial (meter penuh) | `U` | `O` |
| Block (tahan) | `S` | `↓` |

Mode CPU/lokal: `P` pause, `M` suara on/off, `Enter` main lagi, `Esc` kembali ke halaman masuk. Mode online: `Esc` keluar room; permainan otomatis dijeda bersama jika salah satu tab disembunyikan.

Di ponsel, tahan tombol arah untuk bergerak dan `BLOCK` untuk bertahan. Ketuk tombol aksi untuk lompat, pukul, tendang, atau memakai jurus spesial. Mode 2 pemain menampilkan kontrol sentuh untuk kedua pemain.

## Mekanik
- Pukul cepat dan ringan, tendang lambat tapi sakit dan menjatuhkan lawan.
- Pukul yang kena bisa langsung di-cancel ke tendang (combo). Damage combo menurun tiap hit.
- Isi meter spesial dengan mendaratkan serangan atau bertahan dari serangan; tekan tombol jurus saat meter penuh untuk melepas ledakan energi jarak jauh.
- Block hanya efektif dari depan dan mengurangi damage 88%.
- Hitbox/hurtbox nyata: lompat bisa menghindari tendangan rendah.
- Di sudut arena penyerang ikut terdorong mundur.

## Struktur
- `index.html`, `css/` - halaman dan gaya
- `js/audio.js` - efek suara sintetis
- `js/effects.js` - partikel, screen shake, teks damage
- `js/player.js` - fisika, pose (inverse kinematics), menggambar stickman
- `js/combat.js` - data serangan, hitbox, damage, block, combo
- `js/ai.js` - lawan CPU
- `js/game.js` - latar belakang, state game, render
- `js/hud.js` - health bar, timer, banner, menu
- `js/main.js` - input dan game loop
- `js/online.js` - koneksi WebSocket dan sinkronisasi frame
- `server/` - server room code dan relay input multiplayer
