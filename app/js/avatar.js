// ============================================================================
// avatar.js — optional profile pictures (1.11): the round picture (or initials)
// shown for clients and the coach, and the picker with drag-to-position + zoom.
// Pictures are saved as a 320 × 320 JPEG (≈ 20–40 KB) by data.js (saveAvatar).
// ============================================================================
import { S, rerender } from './state.js';
import { esc, sheet, toast, confirmBox, $, I } from './ui.js';
import * as D from './data.js';
import { t } from './i18n.js';

/** Initials from a name (Thai names keep their first letter + vowel marks). */
export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  const first = (w) => { const m = w.match(/^[฀-๿][ัิ-ฺ็-๎]*|^./u); return m ? m[0] : ''; };
  return ((parts[0] ? first(parts[0]) : '?') + (parts[1] ? first(parts[1]) : '')).toUpperCase();
}
/**
 * Round picture: the person's photo if they set one, else their initials on the theme colour.
 * uid = client uid or 'coach'; av = profile.av (when it was set). size in px.
 */
export function avatar(uid, name, av, size = 44, extra = '') {
  const src = D.avatarSrc(uid, av);
  const s = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px`;
  return src
    ? `<span class="av has ${extra}" style="${s};background-image:url('${esc(src)}')" role="img" aria-label="${esc(t('Picture of {name}', { name: name || '' }))}"></span>`
    : `<span class="av ${extra}" style="${s}" aria-hidden="true">${esc(initials(name))}</span>`;
}

function loadImage(file) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return rej(new Error(t('That file is not a photo.')));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => res({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('Could not read that photo.'))); };
    img.src = url;
  });
}
/**
 * Choose / change / remove a profile picture. uid = client uid or 'coach'.
 * The photo can be dragged into place and zoomed; only the circle is kept.
 */
export function avatarSheet(uid, name, av) {
  const has = !!D.avatarSrc(uid, av);
  const st = { img: null, url: null, x: 0, y: 0, z: 1, base: 1 };
  const SZ = 260;
  const s = sheet({
    title: t('Profile picture'),
    html: `<div class="stack avpick">
      <p class="dim small" style="margin:0">${esc(uid === 'coach' ? t('Optional. Your clients see it in their app.') : t('Optional. Only you and {coach} see it.', { coach: (S.coachCard && S.coachCard.name) || t('your coach') }))}</p>
      <div class="avstage" id="av-stage" style="width:${SZ}px;height:${SZ}px">${has ? `<img alt="" src="${esc(D.avatarSrc(uid, av))}" style="width:100%;height:100%;object-fit:cover">` : `<span class="av big" style="width:${SZ}px;height:${SZ}px;font-size:90px">${esc(initials(name))}</span>`}<canvas id="av-c" width="${SZ * 2}" height="${SZ * 2}" class="hide" style="width:${SZ}px;height:${SZ}px"></canvas><i class="avring" aria-hidden="true"></i></div>
      <label class="f hide" id="av-zl"><span>${esc(t('Zoom'))}</span><input type="range" id="av-z" min="1" max="4" step="0.01" value="1"></label>
      <p class="hint hide" id="av-hint" style="margin:-4px 0 0;text-align:center">${esc(t('Drag the photo to move it.'))}</p>
      <label class="btn block" style="cursor:pointer">${I.camera} ${esc(has ? t('Choose a different photo') : t('Choose a photo'))}<input type="file" accept="image/*" id="av-file" class="hide"></label>
      <button class="btn primary block hide" id="av-save">${esc(t('Save picture'))}</button>
      ${has ? `<button class="btn ghost block" id="av-rm">${I.trash} ${esc(t('Remove picture'))}</button>` : ''}
    </div>`,
    onClose() { if (st.url) URL.revokeObjectURL(st.url); },
    onMount(el, api) {
      const c = $('#av-c', el), ctx = c.getContext('2d'), z = $('#av-z', el);
      const draw = () => {
        if (!st.img) return;
        const W = c.width, sc = st.base * st.z, iw = st.img.width * sc, ih = st.img.height * sc;
        // keep the photo covering the whole circle
        st.x = Math.min(0, Math.max(W - iw, st.x)); st.y = Math.min(0, Math.max(W - ih, st.y));
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, W);
        ctx.drawImage(st.img, st.x, st.y, iw, ih);
      };
      $('#av-file', el).onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try {
          const r = await loadImage(f);
          if (st.url) URL.revokeObjectURL(st.url);
          Object.assign(st, { img: r.img, url: r.url, z: 1 });
          const W = c.width; st.base = W / Math.min(r.img.width, r.img.height);
          st.x = (W - r.img.width * st.base) / 2; st.y = (W - r.img.height * st.base) / 2;
          z.value = 1;
          const old = $('#av-stage > img, #av-stage > .av', el); if (old) old.remove();
          for (const id of ['#av-c', '#av-zl', '#av-hint', '#av-save']) $(id, el).classList.remove('hide');
          draw();
        } catch (err) { toast(err.message, true); }
      };
      z.oninput = () => {
        const W = c.width, cx = W / 2, cy = W / 2, old = st.base * st.z;
        st.z = Number(z.value); const now = st.base * st.z;
        st.x = cx - ((cx - st.x) * now) / old; st.y = cy - ((cy - st.y) * now) / old; draw();
      };
      let drag = null;
      c.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y }; c.setPointerCapture(e.pointerId); };
      c.onpointermove = (e) => { if (!drag) return; const k = c.width / c.clientWidth; st.x = drag.sx + (e.clientX - drag.x) * k; st.y = drag.sy + (e.clientY - drag.y) * k; draw(); };
      c.onpointerup = c.onpointercancel = () => { drag = null; };
      $('#av-save', el).onclick = async () => {
        if (!st.img) return;
        const out = document.createElement('canvas'); out.width = out.height = 320;
        out.getContext('2d').drawImage(c, 0, 0, 320, 320);
        let data = out.toDataURL('image/jpeg', 0.85);
        if (data.length > 200000) data = out.toDataURL('image/jpeg', 0.6);
        $('#av-save', el).disabled = true;
        try { await D.saveAvatar(uid, data); api.close(); toast(t('Picture saved')); rerender(); }
        catch (err) { $('#av-save', el).disabled = false; toast(D.errText(err), true); }
      };
      const rm = $('#av-rm', el);
      if (rm) rm.onclick = async () => {
        if (!(await confirmBox(t('Remove your profile picture?'), { ok: t('Remove'), danger: true }))) return;
        try { await D.removeAvatar(uid); api.close(); toast(t('Picture removed')); rerender(); } catch (err) { toast(D.errText(err), true); }
      };
    },
  });
  return s;
}
