// model-source/compress-vrm.cjs — Kompres model VRM untuk web
// ─────────────────────────────────────────────────────────────────────────────
// Pemakaian (sekali saja, butuh paket "sharp" yang TIDAK masuk dependensi game):
//   npm install --no-save sharp
//   node model-source/compress-vrm.cjs model-source/6493143135142452442.vrm public/models/mika.vrm
//   node model-source/compress-vrm.cjs --max=512 model-source/AvatarSample_A.vrm public/models/siswa/a.vrm
//
// VRM 0.x (extensions.VRM) dan VRM 1.0 (extensions.VRMC_vrm) sama-sama didukung.
// --max=N  batas sisi tekstur (bawaan 2048). Siswa latar memakai 512 supaya 15 model
//          tetap muat di memori GPU ponsel (2048² → 512² = 1/16 piksel).
//
// Kompres tekstur VRM (glTF binary) tanpa menyentuh ekstensi VRM:
//  - tekstur > MAX diperkecil ke MAX (bawaan 2048)
//  - tekstur warna → WebP lossy (alpha tetap lossless), normal map → WebP lossless
//  - thumbnail meta → PNG 256 px (tetap PNG demi kompatibilitas meta VRM)
// Tekstur dirujuk lewat EXT_texture_webp (didukung GLTFLoader three.js).
const fs = require('fs');
const sharp = require('sharp');

const args = process.argv.slice(2);
const maxArg = args.find(a => a.startsWith('--max='));
const MAX = maxArg ? parseInt(maxArg.slice(6), 10) : 2048;
const [inPath, outPath] = args.filter(a => !a.startsWith('--'));
if (!inPath || !outPath || !(MAX >= 64)) { console.error('pakai: node model-source/compress-vrm.cjs [--max=N] <masuk.vrm> <keluar.vrm>'); process.exit(1); }
const b = fs.readFileSync(inPath);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('bukan GLB');
const jsonLen = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const binLen = b.readUInt32LE(20 + jsonLen);
const bin = b.slice(binStart, binStart + binLen);

const vrm0 = j.extensions && j.extensions.VRM;          // VRM 0.x
const vrm1 = j.extensions && j.extensions.VRMC_vrm;     // VRM 1.0
if (!vrm0 && !vrm1) throw new Error('bukan VRM (tidak ada ekstensi VRM / VRMC_vrm)');
let thumbImage = -1;
if (vrm0) {
  const thumbTex = vrm0.meta && vrm0.meta.texture;
  if (thumbTex != null && thumbTex >= 0) thumbImage = j.textures[thumbTex].source;
} else if (vrm1.meta && vrm1.meta.thumbnailImage != null) {
  thumbImage = vrm1.meta.thumbnailImage; // VRM 1.0: indeks gambar langsung
}
// Normal map → lossless supaya tidak muncul artefak
// (VRM 0.x: MToon _BumpMap; VRM 1.0: normalTexture glTF biasa)
const normalImages = new Set();
if (vrm0) for (const mp of vrm0.materialProperties || []) {
  const t = mp.textureProperties && mp.textureProperties._BumpMap;
  if (t != null) normalImages.add(j.textures[t].source);
}
for (const m of j.materials || []) {
  if (m.normalTexture && j.textures[m.normalTexture.index]) normalImages.add(j.textures[m.normalTexture.index].source);
}

function viewBytes(i) {
  const bv = j.bufferViews[i];
  return bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
}

(async () => {
  const newView = new Map(); // bufferView index → Buffer baru
  const webpImages = new Set();
  let before = 0, after = 0;

  for (const [i, im] of j.images.entries()) {
    const src = viewBytes(im.bufferView);
    const meta = await sharp(src).metadata();
    let out;
    if (i === thumbImage) {
      out = await sharp(src).resize(256, 256, { fit: 'inside' }).png({ compressionLevel: 9 }).toBuffer();
    } else if (meta.width <= 16) {
      continue; // tekstur mini (8×8) biarkan apa adanya
    } else {
      let s = sharp(src);
      if (meta.width > MAX || meta.height > MAX) s = s.resize(MAX, MAX, { fit: 'inside', kernel: 'lanczos3' });
      out = normalImages.has(i)
        ? await s.webp({ lossless: true, effort: 6 }).toBuffer()
        : await s.webp({ quality: 90, alphaQuality: 100, effort: 6, smartSubsample: true }).toBuffer();
      im.mimeType = 'image/webp';
      webpImages.add(i);
    }
    before += src.length; after += out.length;
    console.log(`img ${i}: ${meta.width}x${meta.height} ${(src.length / 1024) | 0}KB → ${(out.length / 1024) | 0}KB ${webpImages.has(i) ? 'webp' : 'png'}`);
    newView.set(im.bufferView, out);
  }

  // Tekstur yang memakai gambar WebP → EXT_texture_webp (tanpa fallback PNG)
  for (const t of j.textures) {
    if (webpImages.has(t.source)) {
      t.extensions = Object.assign({}, t.extensions, { EXT_texture_webp: { source: t.source } });
      delete t.source;
    }
  }
  j.extensionsUsed = Array.from(new Set([...(j.extensionsUsed || []), 'EXT_texture_webp']));
  j.extensionsRequired = Array.from(new Set([...(j.extensionsRequired || []), 'EXT_texture_webp']));

  // Susun ulang BIN (rata 4 byte)
  const parts = []; let offset = 0;
  j.bufferViews.forEach((bv, i) => {
    const data = newView.get(i) || viewBytes(i);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
    bv.byteOffset = offset; bv.byteLength = data.length;
    parts.push(data); offset += data.length;
  });
  const tailPad = (4 - (offset % 4)) % 4;
  if (tailPad) parts.push(Buffer.alloc(tailPad));
  const newBin = Buffer.concat(parts);
  j.buffers[0].byteLength = newBin.length;

  let jsonBuf = Buffer.from(JSON.stringify(j), 'utf8');
  const jpad = (4 - (jsonBuf.length % 4)) % 4;
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  const total = 12 + 8 + jsonBuf.length + 8 + newBin.length;
  header.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(outPath, Buffer.concat([header, jh, jsonBuf, bh, newBin]));
  console.log(`tekstur: ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`);
  console.log(`file: ${(b.length / 1048576).toFixed(1)} MB → ${(total / 1048576).toFixed(1)} MB`);
})();
