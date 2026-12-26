/* Video plates — 8-tone e-paper photographic dither (Kindle Colorsoft feel).
 * Owner: dither_designer.
 * - 8-tone greyscale ladder from #2B2A27 (darkest) to #E4E1DA (warm paper),
 *   quantised with an 8x8 Bayer ordered dither of 1-step amplitude so neighbouring
 *   levels blend with a fine, print-like grain and zero 1-bit TV static.
 * - Moderate high-key tone curve lifts dark slide backgrounds to ~55-65% tone
 *   so white headlines read cleanly as paper on mid-grey and faces stay sharp.
 * - Duotone whisper: middle ladder tones mix ~18-22% toward topic pigment var(--c);
 *   lightest and darkest stay neutral. Marks off = pure neutral ladder.
 * - Attended (hover / focus / tap) steps cleanly to full 1:1 device-pixel resolution.
 */

(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* 8x8 Bayer matrix normalized to [-0.5, 0.5) */
  const BAYER_8X8 = [
    [ 0, 32,  8, 40,  2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44,  4, 36, 14, 46,  6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [ 3, 35, 11, 43,  1, 33,  9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47,  7, 39, 13, 45,  5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21]
  ].map((row) => row.map((v) => (v + 0.5) / 64 - 0.5));

  const LEVELS = 8;
  const FALLBACK_PAPER = [228, 225, 218]; /* #E4E1DA */
  const DARKEST_INK = [43, 42, 39];       /* #2B2A27 — never solid pure black */
  const FALLBACK_INK = [31, 30, 28];      /* #1F1E1C */

  /* Pigment tint weights per ladder level (0=darkest .. 7=paper).
     Lightest and darkest stay neutral; middle tones get a subtle 18-22% tint. */
  const TINT_WEIGHTS = [0, 0.08, 0.18, 0.22, 0.20, 0.14, 0.05, 0];

  function parseCssColor(str, fallback) {
    if (!str) return fallback;
    const s = str.trim();
    if (s.startsWith('#')) {
      const hex = s.slice(1);
      if (hex.length === 3) {
        return [
          parseInt(hex[0] + hex[0], 16),
          parseInt(hex[1] + hex[1], 16),
          parseInt(hex[2] + hex[2], 16)
        ];
      }
      if (hex.length === 6) {
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16)
        ];
      }
    }
    const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (m) {
      return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
    }
    return fallback;
  }

  function isMarksOff() {
    const root = document.documentElement;
    return root.classList.contains('marks-off') || root.dataset.marks === 'off';
  }

  function buildLadder(plateEl) {
    const plateCs = getComputedStyle(plateEl);
    const paper = parseCssColor(plateCs.getPropertyValue('--paper'), FALLBACK_PAPER);
    const mono = isMarksOff();
    const rawPigment = plateCs.getPropertyValue('--c').trim();
    const pigment = mono ? FALLBACK_INK : parseCssColor(rawPigment, FALLBACK_INK);

    const ladder = new Array(LEVELS);
    for (let k = 0; k < LEVELS; k++) {
      const t = k / (LEVELS - 1);
      let r = DARKEST_INK[0] + (paper[0] - DARKEST_INK[0]) * t;
      let g = DARKEST_INK[1] + (paper[1] - DARKEST_INK[1]) * t;
      let b = DARKEST_INK[2] + (paper[2] - DARKEST_INK[2]) * t;

      const w = mono ? 0 : TINT_WEIGHTS[k];
      if (w > 0) {
        r = r * (1 - w) + pigment[0] * w;
        g = g * (1 - w) + pigment[1] * w;
        b = b * (1 - w) + pigment[2] * w;
      }

      ladder[k] = [Math.round(r), Math.round(g), Math.round(b)];
    }
    return ladder;
  }

  function pulseRefresh(plateEl) {
    if (reducedMotion.matches) return;
    plateEl.classList.remove('is-refreshing');
    void plateEl.offsetWidth;
    plateEl.classList.add('is-refreshing');
    window.setTimeout(() => plateEl.classList.remove('is-refreshing'), 110);
  }

  function renderPlate(state) {
    const { plate, canvas, img, attended } = state;
    if (!img || !img.complete || !img.naturalWidth) return;

    const rect = plate.getBoundingClientRect();
    if (rect.width < 16 || rect.height < 16) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const devW = Math.max(64, Math.round(rect.width * dpr));
    const devH = Math.max(36, Math.round(rect.height * dpr));

    /* Rest: slightly coarser sampling (~68% of device px) for soft e-paper grain.
       Attended: full 1:1 device-pixel resolution in one crisp step. */
    const scale = attended ? 1.0 : 0.68;
    const outW = Math.max(64, Math.round(devW * scale));
    const outH = Math.max(36, Math.round(devH * scale));

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    /* Auto-crop 4:3 YouTube letterbox bars (hqdefault.jpg) to clean 16:9 */
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    let sWidth = sw;
    let sHeight = sh;
    if (Math.abs(sw / sh - 4 / 3) < 0.08) {
      sHeight = Math.round((sw * 9) / 16);
      sy = Math.round((sh - sHeight) / 2);
    }

    ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outW, outH);
    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, outW, outH);
    } catch (_) {
      /* Tainted canvas (sandboxed host): clear what was drawn so the styled <img> fallback shows instead */
      canvas.width = canvas.width;
      canvas.style.display = 'none';
      return;
    }

    const data = imgData.data;
    const total = outW * outH;
    const lum = new Float32Array(total);
    const hist = new Uint32Array(256);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      lum[p] = l;
      hist[Math.min(255, Math.max(0, (l * 255) | 0))]++;
    }

    /* Percentile stretch (2nd to 98th) */
    let acc = 0;
    let p02 = 0;
    let p50 = 0.5;
    let p98 = 1;
    let got02 = false;
    let got50 = false;
    for (let b = 0; b < 256; b++) {
      acc += hist[b];
      const frac = acc / total;
      if (!got02 && frac >= 0.02) { p02 = b / 255; got02 = true; }
      if (!got50 && frac >= 0.50) { p50 = b / 255; got50 = true; }
      if (frac >= 0.98) { p98 = b / 255; break; }
    }

    const lo = p02;
    const hi = Math.max(lo + 0.20, p98);
    const isDark = p50 < 0.28;

    /* Moderate high-key curve:
       - Dark slides lift black floor to ~0.38 (mid-warm-grey ~55-65% tone),
         so white headline text reads cleanly as paper on mid-grey.
       - Brighter photos lift gently (0.14) so faces keep rich photographic depth. */
    const floor = isDark ? 0.38 : 0.14;
    const gamma = isDark ? 0.86 : 0.94;

    const ladder = buildLadder(plate);
    const maxIdx = LEVELS - 1;

    for (let y = 0; y < outH; y++) {
      const bayerRow = BAYER_8X8[y & 7];
      const rowOff = y * outW;
      for (let x = 0; x < outW; x++) {
        const p = rowOff + x;
        let n = (lum[p] - lo) / (hi - lo);
        if (n < 0) n = 0;
        if (n > 1) n = 1;

        const tone = floor + Math.pow(n, gamma) * (1.0 - floor);

        /* Low-amplitude ordered dither: 1 ladder step between neighbouring levels */
        const scaled = tone * maxIdx + bayerRow[x & 7];
        let k = Math.round(scaled);
        if (k < 0) k = 0;
        if (k > maxIdx) k = maxIdx;

        const col = ladder[k];
        const idx = p * 4;
        data[idx] = col[0];
        data[idx + 1] = col[1];
        data[idx + 2] = col[2];
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    plate.classList.add('is-dithered');
  }

  function initPlates() {
    const plates = Array.from(document.querySelectorAll('figure.plate'));
    if (!plates.length) return;

    const instances = [];
    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) => {
          for (const entry of entries) {
            const inst = instances.find((s) => s.plate === entry.target);
            if (inst) renderPlate(inst);
          }
        })
      : null;

    plates.forEach((plate) => {
      const canvas = plate.querySelector('.plate-canvas');
      const img = plate.querySelector('.plate-img');
      const link = plate.querySelector('.plate-link') || plate;
      if (!canvas || !img) return;

      const state = { plate, canvas, img, attended: false };
      instances.push(state);

      function setAttended(next) {
        if (state.attended === next) return;
        state.attended = next;
        plate.classList.toggle('is-attended', next);
        renderPlate(state);
        pulseRefresh(plate);
      }

      if (img.complete && img.naturalWidth) {
        renderPlate(state);
      } else {
        img.addEventListener('load', () => renderPlate(state), { once: true });
      }

      link.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') setAttended(true);
      });
      link.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') setAttended(false);
      });
      link.addEventListener('focus', () => setAttended(true));
      link.addEventListener('blur', () => setAttended(false));
      link.addEventListener('touchstart', () => setAttended(true), { passive: true });

      if (ro) ro.observe(plate);
    });

    /* Re-render all plates when Marks switch toggles */
    document.addEventListener('marks:change', () => {
      instances.forEach((inst) => {
        renderPlate(inst);
        pulseRefresh(inst.plate);
      });
    });

    if (typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => {
        instances.forEach((inst) => renderPlate(inst));
      });
      mo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-marks']
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlates);
  } else {
    initPlates();
  }
})();
