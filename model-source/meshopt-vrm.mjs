// model-source/meshopt-vrm.mjs — Kompres geometri VRM (lossless) dengan EXT_meshopt_compression
// ─────────────────────────────────────────────────────────────────────────────
// Langkah KEDUA setelah compress-vrm.cjs (tekstur → WebP). Pemakaian:
//   npm install --no-save meshoptimizer@0.21.0
//   node model-source/meshopt-vrm.mjs public/models/mika.vrm public/models/mika.vrm
//
// Sebagian besar isi model VRoid adalah morph target ekspresi wajah (±5 MB per
// model, sebagian besar berisi nol). Setiap bufferView geometri (indeks, atribut
// verteks, morph target) dikodekan ulang dengan codec meshopt TANPA kuantisasi
// (tanpa filter), jadi hasil dekodenya identik byte demi byte — kecuali indeks
// segitiga: codec boleh merotasi titik di dalam satu segitiga (a,b,c → b,c,a),
// urutan & arah hadap tetap, jadi bentuknya sama persis. Skrip memeriksa semua
// itu sendiri dengan dekoder milik three.js sebelum menulis file.
//
// Struktur glTF (urutan mesh/accessor/bufferView) tidak berubah, jadi ekstensi
// VRM yang merujuk indeks mesh & morph tetap benar. Game harus memasang
// loader.setMeshoptDecoder(MeshoptDecoder) — lihat src/npc.js, cuking.js, rara.js.
import fs from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptDecoder } from '../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) { console.error('pakai: node model-source/meshopt-vrm.mjs <masuk.vrm> <keluar.vrm>'); process.exit(1); }

const b = fs.readFileSync(inPath);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('bukan GLB');
const jsonLen = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
const EXT = 'EXT_meshopt_compression';
if ((j.extensionsUsed || []).includes(EXT)) { console.log('sudah dikompres meshopt — dilewati'); process.exit(0); }
const binStart = 20 + jsonLen + 8;
const bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jsonLen));

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;

const COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

// Peran tiap bufferView: indeks segitiga / atribut verteks (termasuk morph)
const role = new Map(); // bufferView → { acc, mode }
for (const m of j.meshes) for (const p of m.primitives) {
  const tri = p.mode === undefined || p.mode === 4;
  if (p.indices != null) role.set(j.accessors[p.indices].bufferView, { acc: j.accessors[p.indices], mode: tri ? 'TRIANGLES' : 'INDICES' });
  for (const a of Object.values(p.attributes)) role.set(j.accessors[a].bufferView, { acc: j.accessors[a], mode: 'ATTRIBUTES' });
  for (const t of p.targets || []) for (const a of Object.values(t)) role.set(j.accessors[a].bufferView, { acc: j.accessors[a], mode: 'ATTRIBUTES' });
}
// Hanya bufferView yang dipakai SATU accessor (VRoid: selalu begitu)
const users = new Map();
for (const a of j.accessors) if (a.bufferView != null) users.set(a.bufferView, (users.get(a.bufferView) || 0) + 1);

function sameData(src, back, stride, mode) {
  if (Buffer.compare(Buffer.from(back), Buffer.from(src)) === 0) return true;
  if (mode !== 'TRIANGLES') return false;
  const T = stride === 4 ? Uint32Array : Uint16Array;
  const a = new T(src.slice().buffer), c = new T(back.slice().buffer);
  for (let t = 0; t < a.length; t += 3) {
    const x0 = a[t], x1 = a[t + 1], x2 = a[t + 2];
    const y0 = c[t], y1 = c[t + 1], y2 = c[t + 2];
    const ok = (x0 === y0 && x1 === y1 && x2 === y2) || (x0 === y1 && x1 === y2 && x2 === y0) || (x0 === y2 && x1 === y0 && x2 === y1);
    if (!ok) return false;
  }
  return true;
}

const encoded = new Map(); // bufferView → { data, count, stride, mode }
let geoBefore = 0, geoAfter = 0, skipped = 0;
j.bufferViews.forEach((bv, i) => {
  const r = role.get(i);
  if (!r || users.get(i) !== 1 || (r.acc.byteOffset || 0) !== 0 || r.acc.sparse) { if (r) skipped++; return; }
  const elem = COMP_SIZE[r.acc.componentType] * NUM[r.acc.type];
  const stride = r.mode === 'ATTRIBUTES' ? (bv.byteStride || elem) : COMP_SIZE[r.acc.componentType];
  const count = bv.byteLength / stride;
  const ok = Number.isInteger(count) && count === r.acc.count * (r.mode === 'ATTRIBUTES' ? 1 : 1)
    && (r.mode === 'ATTRIBUTES' ? stride % 4 === 0 && stride <= 256 : (stride === 2 || stride === 4) && (r.mode !== 'TRIANGLES' || count % 3 === 0));
  if (!ok) { skipped++; return; }
  const src = new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength);
  const data = MeshoptEncoder.encodeGltfBuffer(src, count, stride, r.mode);
  // Periksa: hasil dekode harus identik dengan aslinya. Khusus indeks segitiga, codec
  // meshopt boleh MEROTASI titik dalam satu segitiga (a,b,c → b,c,a) — urutan segitiga
  // dan arah hadapnya tetap, jadi bentuk & renderingnya sama persis.
  const back = new Uint8Array(count * stride);
  MeshoptDecoder.decodeGltfBuffer(back, count, stride, data, r.mode);
  if (!sameData(src, back, stride, r.mode)) throw new Error(`bufferView ${i}: hasil dekode berbeda — dibatalkan`);
  geoBefore += src.length;
  if (data.length >= src.length) { geoAfter += src.length; return; }
  geoAfter += data.length;
  encoded.set(i, { data: Buffer.from(data), count, stride, mode: r.mode });
});

// Susun ulang: buffer 0 (BIN) berisi data terkompres & data lain apa adanya;
// buffer 1 = "fallback" kosong yang menampung tata letak asli (spesifikasi EXT_meshopt_compression)
const parts = []; let offset = 0, fbOffset = 0;
const align = n => (4 - (n % 4)) % 4;
j.bufferViews.forEach((bv, i) => {
  const enc = encoded.get(i);
  const data = enc ? enc.data : bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const pad = align(offset);
  if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
  if (enc) {
    fbOffset += align(fbOffset);
    bv.extensions = Object.assign({}, bv.extensions, {
      [EXT]: { buffer: 0, byteOffset: offset, byteLength: data.length, byteStride: enc.stride, count: enc.count, mode: enc.mode },
    });
    bv.buffer = 1; bv.byteOffset = fbOffset; // bv.byteLength tetap = ukuran asli
    fbOffset += bv.byteLength;
  } else {
    bv.buffer = 0; bv.byteOffset = offset; bv.byteLength = data.length;
  }
  parts.push(data); offset += data.length;
});
const tail = align(offset);
if (tail) parts.push(Buffer.alloc(tail));
const newBin = Buffer.concat(parts);
j.buffers = [{ byteLength: newBin.length }, { byteLength: fbOffset, extensions: { [EXT]: { fallback: true } } }];
j.extensionsUsed = Array.from(new Set([...(j.extensionsUsed || []), EXT]));
j.extensionsRequired = Array.from(new Set([...(j.extensionsRequired || []), EXT]));

let jsonBuf = Buffer.from(JSON.stringify(j), 'utf8');
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(align(jsonBuf.length), 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
const total = 12 + 8 + jsonBuf.length + 8 + newBin.length;
header.writeUInt32LE(total, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(outPath, Buffer.concat([header, jh, jsonBuf, bh, newBin]));
const mb = n => (n / 1048576).toFixed(2);
console.log(`geometri: ${mb(geoBefore)} MB → ${mb(geoAfter)} MB (${encoded.size} bufferView dikompres, ${skipped} dilewati)`);
console.log(`file: ${mb(b.length)} MB → ${mb(total)} MB`);
