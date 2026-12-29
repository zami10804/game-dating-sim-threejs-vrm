// src/device.js — Deteksi perangkat: kontrol sentuh (ponsel/tablet) atau mouse
// ─────────────────────────────────────────────────────────────────────────────
// Dibaca SEKALI saat halaman dimuat. Pengaturan "Kontrol layar sentuh"
// (Otomatis/Aktif/Mati) berlaku setelah muat ulang. URL ?touch=1 / ?touch=0
// memaksa mode tertentu (berguna untuk mencoba di laptop).
import { getSettings } from './save.js';

const forced = new URLSearchParams(window.location.search).get('touch');
const pref   = getSettings().touch;

/** Layar sentuh tanpa mouse (ponsel/tablet). */
export const IS_COARSE = typeof matchMedia === 'function'
  && matchMedia('(hover: none) and (pointer: coarse)').matches;

/** Kontrol sentuh aktif (joystick, geser untuk melihat, tombol di layar). */
export const TOUCH = forced === '1' ? true
  : forced === '0' ? false
  : pref === 'on' ? true
  : pref === 'off' ? false
  : IS_COARSE;

if (TOUCH) document.documentElement.classList.add('touch');

/** Petunjuk tombol di layar sentuh: [E] = tombol ✋; "[J]", "[M]", … dibuang (tidak ada keyboard). */
export const keyText = text => (TOUCH && text ? String(text).replace(/\[E\]/g, '[✋]').replace(/ \[[A-Z]\]/g, '') : text);
