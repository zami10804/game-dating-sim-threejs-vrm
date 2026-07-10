# Fall in Love — Web Starter (Three.js + three-vrm)

Starter project pengganti Unity untuk "Fall in Love", dibangun dengan
JavaScript murni + Three.js + `@pixiv/three-vrm`. Semua coding bisa
dilakukan di VS Code; satu-satunya tool tambahan adalah Node.js
(command-line, tanpa GUI sendiri) untuk menjalankan dev server, dan
browser untuk melihat hasilnya.

## Yang sudah disiapkan

- Scene 3D ruang kelas: lantai, dinding, langit-langit, whiteboard,
  pintu, jendela, lampu, meja+kursi guru, dan 16 meja+kursi siswa
  (lihat `src/environment.js`)
- Kontrol first-person: WASD untuk gerak, mouse untuk melihat sekitar
  (klik pada layar untuk mengaktifkan, ESC untuk keluar)
- Batas dinding sederhana supaya pemain tidak bisa jalan menembus
  tembok (belum collision per-objek seperti meja/kursi)
- Loader untuk avatar VRM, otomatis dimuat dari
  `public/models/sample.vrm`

## Cara menjalankan

Butuh Node.js terinstal (cek dengan `node -v` di terminal VS Code).
Kalau belum ada, download dari nodejs.org — instalasinya sekali saja,
setelah itu semua dikerjakan lewat terminal.

```bash
npm install
npm run dev
```

Setelah `npm run dev` jalan, buka URL yang muncul di terminal
(biasanya `http://localhost:5173`) di browser.

## Menambahkan avatar VRM-mu

Taruh file `.vrm` milikmu di:

```
public/models/sample.vrm
```

Kalau belum punya model, kamu bisa coba sample gratis dari VRoid Hub
atau export karakter dari VRoid Studio dalam format `.vrm`. Selama
nama file dan lokasinya sama, akan otomatis termuat saat reload.

## Struktur folder

```
fall-in-love-web/
├── index.html          # entry point, juga berisi overlay instruksi
├── package.json
├── public/
│   └── models/          # taruh file .vrm di sini
└── src/
    ├── main.js           # setup scene, kamera, kontrol, loader VRM
    └── environment.js     # bangunan ruang kelas: dinding, meja, kursi, dll
```

## Menyesuaikan tata letak ruangan

Semua furnitur dibuat dari primitif kotak (`THREE.BoxGeometry`) di
`src/environment.js` — belum pakai model 3D asli, supaya mudah
dipahami dan diubah dulu. Untuk mengubah jumlah/posisi meja siswa,
ubah array `columnX` dan `rowZ` di fungsi `createClassroom()`. Untuk
mengubah ukuran ruangan, ubah `ROOM_WIDTH`/`ROOM_DEPTH`/`ROOM_HEIGHT`
(dan `CLASSROOM_SIZE` yang di-export akan otomatis ikut, karena
dipakai juga oleh `main.js` untuk posisi spawn dan batas dinding).

Kalau nanti mau ganti ke model 3D asli (misalnya meja/kursi dari
Blender atau aset yang dibeli), tinggal ganti isi `createDesk()` /
`createChair()` dengan `GLTFLoader` seperti pada avatar VRM.

## Langkah selanjutnya yang masih perlu dibangun sendiri

Starter ini baru mencakup eksplorasi 3D + avatar. Beberapa sistem
dari versi Unity yang belum ada dan perlu ditambahkan bertahap:

- **Sistem dialog** — bisa mulai dari data sederhana (array/JSON
  berisi baris dialog) yang ditampilkan lewat elemen HTML/CSS di atas
  canvas Three.js.
- **AI kejar-kejaran/deteksi** — perlu state machine sederhana
  (idle → detect → chase → lose) plus raycasting untuk garis pandang;
  untuk pathfinding di level yang lebih kompleks, pertimbangkan
  library `three-pathfinding`.
- **Sistem save/load** — di web ini biasanya pakai `localStorage`
  atau `IndexedDB` (bukan file system seperti di Unity).
- **Manajemen scene/level** — karena Three.js tidak punya konsep
  "scene file" seperti Unity, biasanya dibuat sebagai modul JS
  terpisah per level yang di-load/unload secara manual.

Tidak masalah membangun ini sedikit-sedikit; struktur di atas sengaja
dibuat minimal supaya mudah dikembangkan sesuai kebutuhan.
