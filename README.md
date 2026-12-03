# Paddy Rush — Balapan Senja di Sawah

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/goperek48/racing-game-entry2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/goperek48/racing-game-entry2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Paddy Rush** — balapan top-down di trek sawah waktu senja. Tujuh mobil,
tiga lap, satu garis finis: rebut posisi pertama di trek berkelok dengan
hairpin, S-curve, boost pad, dan lumpur yang bikin mobilmu melambat.

## Cara main

- **↑/W** gas • **↓/S** rem/mundur • **←/→** belok • **Spasi** drift
- **Enter** mulai • **P** jeda • **M** bisu • **R** kembali ke trek
- Tombol sentuh di layar untuk mouse/ponsel

## Yang ada di dalam game

- **Trek sawah yang gampang dikenali**: petak-petak padi hijau dan emas,
  saluran irigasi, gubuk beratap merah, dan pohon palem di sekeliling aspal
- **7 pembalap** dengan warna, nomor, dan skill beda-beda; AI mengikuti
  racing line, mengerem di tikungan tajam, dan menyalip mobil yang lambat
- **3 lap dengan 4 gate**: potong jalan tidak dihitung — lap baru sah kalau
  semua gate dilewati berurutan
- **Boost pad biru** di tiga titik trek: lewati untuk ngebut ekstra
- **Lumpur di luar trek**: keluar aspal, kecepatanmu jatuh; balik ke trek
  atau pakai tombol R
- **Drift dan skid mark**: rem tangan di tikungan, tinggalkan bekas ban
- **Suara sintetis** (WebAudio, tanpa file audio): dengung mesin, decit ban,
  bunyi boost, dan fanfare finis
- **HUD lengkap**: lap, posisi, waktu, speedometer, dan minimap trek
- **Layar menu, countdown 3-2-1-GO, dan klasemen akhir** dengan waktu tiap
  pembalap

## Main lokal

Buka `game/index.html` di desktop Chrome (tanpa build step, tanpa network).
Untuk screenshot deterministik: `?shot=start|play|end|menu&seed=7`.

## Entri make.fun

Dibangun untuk kompetisi
[best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000).
`main.ts` menyalin `game/` dan `screenshots/` ke `/output` dan menulis
`dossier.json` dengan library `vendor/makefun-game.ts` dari kit.
