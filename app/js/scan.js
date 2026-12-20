// ============================================================================
// scan.js — the barcode camera (1.16). Everything is read on the phone: the
// picture never leaves it. Opens as a sheet; resolves to the digits, or null.
// ============================================================================
import { $, I, esc, sheet, toast } from './ui.js';
import { t } from './i18n.js';
import { cleanCode } from './off.js';

/** Grey values of a canvas area, cleaned up: rows averaged (removes noise), optionally slanted (tilted codes). */
function grey(px, w, h, slant) {
  const a = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const dx = slant ? Math.round((y - h / 2) * slant) : 0;
    for (let x = 0; x < w; x++) { const q = x + dx; if (q < 0 || q >= w) { a[y * w + x] = 128; continue; } const i = (y * w + q) * 4; a[y * w + x] = (px[i] + 2 * px[i + 1] + px[i + 2]) >> 2; }
  }
  if (slant === null) return a;
  const o = new Uint8ClampedArray(w * h), n = 7;
  for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y < h; y++) { s += a[y * w + x]; if (y >= n) s -= a[(y - n) * w + x]; o[y * w + x] = s / Math.min(y + 1, n); } }
  return o;
}
const SLANTS = [0, 0.12, -0.12, 0.28, -0.28];

/** Read a barcode from a still picture (a photo of the pack). */
export async function readImage(img, decodeLum) {
  const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
  for (const max of [1000, 1600, 600]) for (const turn of [false, true]) {
    const k = Math.min(1, max / Math.max(W0, H0)), w = Math.round(W0 * k), h = Math.round(H0 * k);
    const c = document.createElement('canvas'); c.width = turn ? h : w; c.height = turn ? w : h;
    const x = c.getContext('2d', { willReadFrequently: true });
    if (turn) { x.translate(h, 0); x.rotate(Math.PI / 2); }
    x.drawImage(img, 0, 0, w, h);
    const px = x.getImageData(0, 0, c.width, c.height).data;
    for (const s of SLANTS) { const r = cleanCode(decodeLum(grey(px, c.width, c.height, s), c.width, c.height)); if (r) return r; }
  }
  return null;
}

export function scanSheet() {
  return new Promise((resolve) => {
    let stream = null, timer = 0, done = false, dec = null, last = '', k = 0, native = null;
    const finish = (code) => { if (done) return; done = true; clearTimeout(timer); if (stream) stream.getTracks().forEach((x) => x.stop()); document.removeEventListener('visibilitychange', onHide); resolve(code); };
    const onHide = () => { if (document.hidden) api.close(); };
    const api = sheet({
      title: t('Scan a barcode'),
      onClose: () => finish(null),
      html: `<div class="stack">
        <div class="scan" id="sc-box"><video id="sc-v" playsinline muted autoplay aria-label="${esc(t('Camera'))}"></video><i class="sc-f" aria-hidden="true"></i><button type="button" class="btn sm hide" id="sc-t">${esc(t('Light'))}</button></div>
        <p class="sc-m" id="sc-m" role="status">${esc(t('Starting the camera…'))}</p>
        <div class="grid2"><label class="btn" style="cursor:pointer">${I.camera} ${esc(t('Use a photo'))}<input type="file" accept="image/*" id="sc-p" class="hide"></label>
        <button type="button" class="btn" id="sc-ty">${esc(t('Type number'))}</button></div>
        <div class="row hide" id="sc-n"><input class="in grow" id="sc-c" inputmode="numeric" autocomplete="off" maxlength="18" aria-label="${esc(t('Barcode number'))}" placeholder="${esc(t('e.g. 8851959132012'))}"><button type="button" class="btn primary" id="sc-go">${esc(t('Find'))}</button></div>
        <p class="hint" style="margin:0">${esc(t('The camera picture stays on your phone. Only the barcode number is sent to Open Food Facts, a free food database.'))}</p></div>`,
      async onMount(el) {
        const v = $('#sc-v', el), msg = (m) => { $('#sc-m', el).textContent = m; };
        const ok = (code) => { const c = cleanCode(code); if (!c || done) return false; try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* optional */ } const p = c; finish(p); api.close(); return true; };
        const typed = () => { if (!ok($('#sc-c', el).value)) toast(t('That number doesn\'t look right. Check the digits under the bars.'), true); };
        $('#sc-ty', el).onclick = () => { $('#sc-n', el).classList.remove('hide'); $('#sc-c', el).focus(); };
        $('#sc-go', el).onclick = typed; $('#sc-c', el).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); typed(); } };
        const lib = import('./vendor/ean.js').then((m) => { dec = m.decodeLum; return dec; }).catch(() => null);
        $('#sc-p', el).onchange = async (e) => {
          const f = e.target.files[0]; e.target.value = ''; if (!f) return;
          msg(t('Reading the photo…'));
          const url = URL.createObjectURL(f), img = new Image(); img.src = url;
          try { await img.decode(); const d = await lib; const c = d && await readImage(img, d); if (!ok(c)) msg(t('No barcode found in that photo. Try closer, in good light, or type the number.')); } catch (err) { msg(t('No barcode found in that photo. Try closer, in good light, or type the number.')); } finally { URL.revokeObjectURL(url); }
        };
        const noCam = (m) => { $('#sc-box', el).classList.add('hide'); msg(m); $('#sc-n', el).classList.remove('hide'); const ty = $('#sc-ty', el); ty.classList.add('hide'); ty.parentElement.classList.remove('grid2'); ty.parentElement.classList.add('stack'); };
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noCam(t('This browser can\'t open the camera. Use a photo or type the number.'));
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
        catch (e) { return noCam(e && e.name === 'NotAllowedError' ? t('The camera is blocked for this app. Allow it in your phone settings, use a photo, or type the number.') : t('The camera didn\'t start. Use a photo or type the number.')); }
        if (done) { stream.getTracks().forEach((x) => x.stop()); return; }
        document.addEventListener('visibilitychange', onHide);
        v.srcObject = stream; try { await v.play(); } catch (e) { /* autoplay attribute does it */ }
        const track = stream.getVideoTracks()[0];
        try { const cap = track.getCapabilities ? track.getCapabilities() : {}; if (cap.focusMode && cap.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); if (cap.torch) { let on = false; const b = $('#sc-t', el); b.classList.remove('hide'); b.onclick = () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); b.classList.toggle('primary', on); }; } } catch (e) { /* optional extras */ }
        try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('ean_13')) native = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } catch (e) { native = null; }
        await lib;
        if (!dec && !native) return noCam(t('The scanner didn\'t load. Check your connection, or type the number.'));
        msg(t('Hold the barcode inside the frame'));
        const t0 = Date.now(); let hinted = false;
        const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
        const tick = async () => {
          if (done) return;
          const vw = v.videoWidth, vh = v.videoHeight;
          if (vw && vh) {
            let code = null;
            if (native) { try { const r = await native.detect(v); if (r[0]) code = cleanCode(r[0].rawValue); } catch (e) { native = null; } }
            if (!code && dec && !done) { // the part inside the frame; every third look is for a code standing on its side
              const turn = k % 3 === 2, sw = vw * 0.9, sh = Math.min(vh * 0.6, sw * 0.6), z = Math.min(1, 900 / sw), w = Math.round(sw * z), h = Math.round(sh * z);
              if (turn) { const side = Math.min(vw, vh) * 0.9, zz = Math.min(1, 800 / side); c.width = Math.round(side * zz); c.height = Math.round(side * zz * 0.6); x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(Math.PI / 2); x.scale(zz, zz); x.drawImage(v, -vw / 2, -vh / 2); x.restore(); }
              else { c.width = w; c.height = h; x.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h); }
              const px = x.getImageData(0, 0, c.width, c.height).data;
              code = cleanCode(dec(grey(px, c.width, c.height, SLANTS[k % SLANTS.length]), c.width, c.height)); k++;
            }
            if (code && code === last) { ok(code); return; } // the same digits twice in a row: no misread
            if (code) last = code;
          }
          if (!hinted && Date.now() - t0 > 9000) { hinted = true; msg(t('Not reading? Move a little further away, avoid shine, or type the number.')); }
          timer = setTimeout(tick, 70);
        };
        tick();
      },
    });
  });
}
