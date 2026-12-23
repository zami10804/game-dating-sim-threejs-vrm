// src/i18n.js — Bahasa permainan: Indonesia (default) / English
// ─────────────────────────────────────────────────────────────────────────────
// Teks ditulis berpasangan di tempatnya: L('Teks Indonesia', 'English text').
// Bahasa dibaca SEKALI saat halaman dimuat (pengaturan "Bahasa"); menggantinya
// memuat ulang halaman. Untuk pengujian bisa juga lewat URL: ?lang=en
import { getSettings } from './save.js';

const fromUrl = new URLSearchParams(window.location.search).get('lang');
export const LANG = fromUrl === 'en' || fromUrl === 'id'
  ? fromUrl
  : (getSettings().lang === 'en' ? 'en' : 'id');
export const isEN = LANG === 'en';

/** Pilih teks sesuai bahasa aktif. */
export function L(id, en) {
  return isEN && en != null ? en : id;
}

document.documentElement.lang = LANG;
