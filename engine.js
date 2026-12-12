(function () {
'use strict';
const W = 1080, H = 1920, PI2 = Math.PI * 2;
const FONT = 'Montserrat,Roboto,"Helvetica Neue",Arial,sans-serif';
const LX = 510, LY = 1260, CX = 540, CY = 560, CS = 540;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeOutExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
const easeOutBounce = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const at = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, (t * 100) | 0))] || 0;
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- colour ---------- */
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, s, l];
}
function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  let r, g, b;
  if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

function extractPalette(img, seedBase) {
  const bins = Array.from({ length: 24 }, () => ({ w: 0, h: 0, s: 0, l: 0 }));
  let sig = 0, avgs = 0;
  if (img) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 48;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data;
    for (let i = 0; i < d.length; i += 4) {
      const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
      sig = (Math.imul(sig, 31) + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0;
      avgs += s;
      if (l < .08 || l > .94) continue;
      const w = (0.05 + s * s) * (1 - Math.abs(l - .5));
      const b = bins[Math.floor(h / 15) % 24];
      b.w += w; b.h += h * w; b.s += s * w; b.l += l * w;
    }
    avgs /= 2304;
  }
  const sorted = bins.filter(b => b.w > 0).map(b => ({ h: b.h / b.w, w: b.w })).sort((a, b) => b.w - a.w);
  const picks = [];
  for (const b of sorted) { if (picks.every(p => hueDist(p.h, b.h) > 35)) picks.push(b); if (picks.length >= 3) break; }
  const seed = ((seedBase || 1) ^ sig) >>> 0;
  const gray = !img || !picks.length || avgs < .08;
  const base = gray ? seed % 360 : picks[0].h;
  const h1 = base;
  const h2 = (!gray && picks[1]) ? picks[1].h : base + 150;
  const h3 = (!gray && picks[2]) ? picks[2].h : base + 215;
  const cols = [hsl2rgb(h1, .88, .6), hsl2rgb(h2, .9, .62), hsl2rgb(h3, .9, .64), hsl2rgb(h1, .85, .84)];
  return { cols, dark: hsl2rgb(h1, .55, .07), seed };
}

/* ---------- audio analysis (100 values / sec) ---------- */
function silence() { const z = () => new Float32Array(1); return { bass: z(), kick: z(), mid: z(), full: z() }; }
function norm(a) { const s = Float32Array.from(a).sort(); const p = Math.max(s[Math.floor(s.length * .97)] || 0, 1e-6); for (let i = 0; i < a.length; i++) a[i] = Math.min(1.3, a[i] / p); }
function follow(a, dec) { const o = new Float32Array(a.length); let e = 0; for (let i = 0; i < a.length; i++) { e = Math.max(a[i], e * dec); o[i] = Math.min(1, e); } return o; }
function analyze(buf) {
  const sr = buf.sampleRate, hop = Math.floor(sr / 100), frames = Math.floor(buf.length / hop);
  const c0 = buf.getChannelData(0), c1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : c0;
  const bass = new Float32Array(frames), mid = new Float32Array(frames), full = new Float32Array(frames);
  const a1 = 1 - Math.exp(-PI2 * 150 / sr), a2 = 1 - Math.exp(-PI2 * 2000 / sr);
  let lp = 0, lp2 = 0;
  for (let f = 0; f < frames; f++) {
    let sb = 0, sm = 0, sf = 0; const s0 = f * hop;
    for (let i = s0; i < s0 + hop; i++) {
      const x = (c0[i] + c1[i]) * .5; lp += a1 * (x - lp); lp2 += a2 * (x - lp2);
      const m = lp2 - lp; sb += lp * lp; sm += m * m; sf += x * x;
    }
    bass[f] = Math.sqrt(sb / hop); mid[f] = Math.sqrt(sm / hop); full[f] = Math.sqrt(sf / hop);
  }
  norm(bass); norm(mid); norm(full);
  const kick = new Float32Array(frames); let e = 0;
  for (let f = 0; f < frames; f++) {
    let avg = 0, c = 0; for (let j = Math.max(0, f - 12); j < f; j++) { avg += bass[j]; c++; }
    avg = c ? avg / c : 0;
    const d = Math.max(0, bass[f] - avg * 1.05) * 2.6; e = Math.max(d, e * .9); kick[f] = Math.min(1, e);
  }
  return { bass: follow(bass, .93), kick, mid: follow(mid, .9), full: follow(full, .95) };
}

/* ---------- renderer ---------- */
const STYLES_POOL = {
  short: ['zoom', 'slam', 'glitch', 'pop', 'blur'],
  mid: ['pop', 'slide', 'wave', 'blur', 'bounce', 'karaoke'],
  long: ['karaoke', 'slide', 'typewriter', 'pop']
};

function createRenderer(S) {
  let blurCv = null, coverCv = null, avCv = null, range = null;
  let layoutCache = new Map(), orderKey = null, order = [0, 1, 2, 3, 4, 5];

  function rebuild() {
    layoutCache = new Map();
    if (!S.palette) S.palette = extractPalette(S.cover, hashStr((S.title || '') + S.seed));
    const P = S.palette;
    coverCv = document.createElement('canvas'); coverCv.width = coverCv.height = 600;
    const cc = coverCv.getContext('2d');
    if (S.cover) {
      const iw = S.cover.naturalWidth || S.cover.width, ih = S.cover.naturalHeight || S.cover.height, s = Math.min(iw, ih);
      cc.drawImage(S.cover, (iw - s) / 2, (ih - s) / 2, s, s, 0, 0, 600, 600);
    } else {
      const g = cc.createLinearGradient(0, 0, 600, 600); g.addColorStop(0, rgb(P.cols[0])); g.addColorStop(1, rgb(P.cols[1]));
      cc.fillStyle = g; cc.fillRect(0, 0, 600, 600);
      cc.fillStyle = 'rgba(255,255,255,.9)'; cc.font = '800 320px ' + FONT; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('♪', 300, 320);
    }
    blurCv = document.createElement('canvas'); blurCv.width = 270; blurCv.height = 480;
    const b = blurCv.getContext('2d');
    b.fillStyle = rgb(P.dark); b.fillRect(0, 0, 270, 480);
    b.filter = 'blur(10px) saturate(1.5)';
    if (b.filter === 'none') {
      const t = document.createElement('canvas'); t.width = 27; t.height = 48; const tc = t.getContext('2d');
      tc.drawImage(coverCv, (27 - 64) / 2, (48 - 64) / 2, 64, 64); b.imageSmoothingEnabled = true; b.drawImage(t, 0, 0, 270, 480);
    } else b.drawImage(coverCv, (270 - 640) / 2, (480 - 640) / 2, 640, 640);
    b.filter = 'none';
    if (S.avatar) {
      avCv = document.createElement('canvas'); avCv.width = avCv.height = 256;
      const a = avCv.getContext('2d'); const iw = S.avatar.naturalWidth || S.avatar.width, ih = S.avatar.naturalHeight || S.avatar.height, s = Math.min(iw, ih);
      a.beginPath(); a.arc(128, 128, 128, 0, PI2); a.clip(); a.drawImage(S.avatar, (iw - s) / 2, (ih - s) / 2, s, s, 0, 0, 256, 256);
    } else avCv = null;
  }

  /* --- backgrounds --- */
  const SCENES = [
    // 0 tunnel
    (c, t, E, cc, k, a) => {
      c.save(); c.globalAlpha = a; c.translate(W / 2, H * .4);
      const n = [3, 4, 6, 8][k % 4], N = 16;
      for (let j = 0; j < N; j++) {
        const z = (j / N + t * .12) % 1, r = Math.pow(z, 2.3) * 1500;
        c.save(); c.rotate(t * .25 * ((k & 1) ? 1 : -1) + z * 1.2); c.beginPath();
        for (let i = 0; i <= n; i++) { const an = i / n * PI2; const x = Math.cos(an) * r, y = Math.sin(an) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.closePath(); c.lineWidth = 2 + z * z * (12 + E.bass * 10); c.strokeStyle = rgba(cc[j % 3], z * .9 * (.4 + E.kick * .55)); c.stroke(); c.restore();
      }
      c.restore();
    },
    // 1 embers
    (c, t, E, cc, k, a) => {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
      for (let i = 0; i < 80; i++) {
        const r1 = hash(i + k), r2 = hash(i * 3.1 + k), r3 = hash(i * 7.7 + k), sp = 70 + r2 * 220;
        const y = H + 60 - ((t * sp + r3 * H * 1.6) % (H * 1.3)), x = r1 * W + Math.sin(t * .8 + i) * 40, s = (3 + r3 * 10) * (1 + E.bass * .6) * 2.5;
        const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, rgba(cc[i % 3], .25 + .6 * r2)); g.addColorStop(1, rgba(cc[i % 3], 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, PI2); c.fill();
      }
      c.restore();
    },
    // 2 waves
    (c, t, E, cc, k, a) => {
      c.save(); c.globalAlpha = a;
      for (let l = 0; l < 5; l++) {
        const base = H * (.62 + l * .07), amp = (40 + l * 14) * (.5 + E.bass * 1.3), f = .004 + l * .0012;
        c.beginPath(); c.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) c.lineTo(x, base + Math.sin(x * f + t * (.8 + l * .35) + l * 1.7) * amp + Math.sin(x * f * 2.3 - t * .9) * amp * .4);
        c.lineTo(W, H); c.closePath(); c.fillStyle = rgba(cc[l % 3], .16 + l * .02); c.fill();
        c.strokeStyle = rgba(cc[(l + 1) % 3], .5); c.lineWidth = 3; c.stroke();
      }
      c.restore();
    },
    // 3 synth grid + sun
    (c, t, E, cc, k, a) => {
      c.save(); c.globalAlpha = a; const hy = H * .58;
      const sg = c.createLinearGradient(0, hy - 420, 0, hy); sg.addColorStop(0, rgba(cc[0], .85)); sg.addColorStop(1, rgba(cc[1], .85));
      c.fillStyle = sg; c.beginPath(); c.arc(W / 2, hy - 130, 290 * (1 + E.bass * .06), 0, PI2); c.fill();
      c.fillStyle = 'rgba(0,0,0,.55)'; for (let s = 0; s < 6; s++) c.fillRect(W / 2 - 320, hy - 130 + s * 38 + 10, 640, 3 + s * 3);
      const fg = c.createLinearGradient(0, hy, 0, H); fg.addColorStop(0, 'rgba(0,0,0,.2)'); fg.addColorStop(1, 'rgba(0,0,0,.65)');
      c.fillStyle = fg; c.fillRect(0, hy, W, H - hy);
      c.lineWidth = 3;
      for (let j = 0; j < 14; j++) { const p = (j + (t * .6) % 1) / 14, y = hy + Math.pow(p, 2.2) * (H - hy); c.strokeStyle = rgba(cc[0], .12 + .5 * p + E.kick * .2); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      for (let i = -12; i <= 12; i++) { c.strokeStyle = rgba(cc[2], .35); c.beginPath(); c.moveTo(W / 2 + i * 40, hy); c.lineTo(W / 2 + i * 420, H); c.stroke(); }
      c.restore();
    },
    // 4 rays
    (c, t, E, cc, k, a) => {
      c.save(); c.globalAlpha = a; c.translate(W / 2, H * .3); c.rotate(t * .12); c.globalCompositeOperation = 'lighter';
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * PI2, a1 = a0 + PI2 / n * .45; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 2200, a0, a1); c.closePath();
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 2000); g.addColorStop(0, rgba(cc[i % 3], .28 + E.kick * .25)); g.addColorStop(1, rgba(cc[i % 3], 0));
        c.fillStyle = g; c.fill();
      }
      c.restore();
    },
    // 5 equalizer
    (c, t, E, cc, k, a) => {
      c.save(); c.globalAlpha = a; const n = 36, bw = W / n;
      for (let i = 0; i < n; i++) {
        const f = Math.abs(i - n / 2) / (n / 2);
        const v = (.25 + .75 * (Math.sin(t * 3 + i * .7) * .5 + .5)) * (.35 + E.bass * (1 - f) * 1.1 + E.mid * f * .9), h = Math.max(8, v * 520);
        c.fillStyle = rgba(cc[i % 3], .55); rr(c, i * bw + 6, H - h, bw - 12, h, 14); c.fill();
        c.fillStyle = rgba(cc[(i + 1) % 3], .25); rr(c, i * bw + 6, -20, bw - 12, h * .45 + 20, 14); c.fill();
      }
      c.restore();
    }
  ];

  const styleOf = (L, idx) => {
    if (L.style && L.style !== 'auto') return L.style;
    const txt = L.text || '', w = txt.trim().split(/\s+/).length;
    const pool = (w <= 3 && txt.length <= 18) ? STYLES_POOL.short : txt.length <= 34 ? STYLES_POOL.mid : STYLES_POOL.long;
    return pool[(hashStr(txt) + (S.seed | 0) * 7 + idx) % pool.length];
  };

  function getLayout(ctx, idx, text) {
    const key = idx + '|' + text, hit = layoutCache.get(key); if (hit) return hit;
    const words = text.trim().split(/\s+/).filter(Boolean); if (!words.length) return null;
    const n = text.length, maxW = 820; let fs = n <= 10 ? 200 : n <= 18 ? 150 : n <= 30 ? 112 : n <= 48 ? 90 : 72;
    for (;;) {
      ctx.font = `800 ${fs}px ${FONT}`;
      const sp = ctx.measureText(' ').width; let cc = 0, tooWide = false;
      const items = words.map(w => { const o = { s: w, w: ctx.measureText(w).width, c0: cc }; cc += w.length + 1; o.c1 = o.c0 + w.length; if (o.w > maxW) tooWide = true; return o; });
      const rows = []; let row = { ws: [], w: 0 };
      for (const it of items) { if (row.ws.length && row.w + sp + it.w > maxW) { rows.push(row); row = { ws: [], w: 0 }; } row.w += (row.ws.length ? sp : 0) + it.w; row.ws.push(it); }
      rows.push(row);
      const lh = fs * 1.12, bh = rows.length * lh;
      if ((tooWide || bh > 620) && fs > 40) { fs = Math.floor(fs * .88); continue; }
      rows.forEach((r, ri) => { let x = -r.w / 2; const y = -bh / 2 + lh * (ri + .5); for (const it of r.ws) { it.x = x; it.y = y; x += it.w + sp; } });
      const res = { fs, items, total: Math.max(1, text.length) }; layoutCache.set(key, res); return res;
    }
  }

  function drawLyric(ctx, idx, t, E, P, style) {
    const L = S.sorted[idx]; if (!L || !L.text || !L.text.trim()) return;
    const nx = S.sorted[idx + 1], start = L.t, dur = Math.max(.35, nx ? Math.min(nx.t - start, 8) : 6), lt = t - start;
    if (lt > dur + .02) return;
    const lay = getLayout(ctx, idx, L.text); if (!lay) return;
    const ew = Math.min(.28, dur * .3), ex = clamp((lt - (dur - ew)) / ew), exA = 1 - ex, glowC = P.cols[idx % 3];
    const vis = Math.floor(clamp(lt / (dur * .55)) * lay.total);
    ctx.save(); ctx.translate(LX, LY - ex * 36);
    let ls = 1 + E.kick * .025; if (style === 'zoom') ls = lerp(2.6, 1, easeOutExpo(clamp(lt / .42))) + lt * .012 + E.kick * .05;
    ctx.scale(ls, ls); ctx.textBaseline = 'middle'; ctx.font = `800 ${lay.fs}px ${FONT}`; ctx.lineJoin = 'round';
    for (let i = 0; i < lay.items.length; i++) {
      const it = lay.items[i]; let a = 1, sx = 1, dy = 0, rot = 0, glow = 26, txt = it.s, align = 'center', kp = -1;
      const dly = (it.c0 / lay.total) * Math.min(dur * .5, 1.1), p = clamp((lt - dly) / .38);
      switch (style) {
        case 'slide': a = p; dy = (1 - easeOutCubic(p)) * 90; break;
        case 'bounce': a = Math.min(1, p * 4); dy = -(1 - easeOutBounce(p)) * 420; break;
        case 'wave': sx = Math.max(.001, easeOutBack(p)); a = Math.min(1, p * 3); dy = Math.sin(t * 6 + i * .7) * 14 * p; break;
        case 'blur': a = p; sx = lerp(1.5, 1, easeOutCubic(p)); glow = lerp(90, 22, p); break;
        case 'zoom': a = clamp(lt / .1); glow = 50; break;
        case 'glitch': a = clamp(lt / .05); if (lt < .35 && hash(Math.floor(lt * 50) + idx) > .65) a = .25; break;
        case 'slam': { const q = clamp((lt - dly * .6) / .22); a = clamp(q * 4); sx = lerp(3, 1, easeOutCubic(q)); rot = (hash(i + idx * 7) - .5) * .5 * (1 - q); break; }
        case 'typewriter': { const v = clamp(vis - it.c0, 0, it.s.length); txt = it.s.slice(0, v); align = 'left'; if (!v) a = 0; break; }
        case 'karaoke': {
          const ws = (it.c0 / lay.total) * dur * .9, we = (it.c1 / lay.total) * dur * .9;
          kp = clamp((lt - ws) / Math.max(.08, we - ws)); a = clamp(lt / .25); dy = (1 - easeOutCubic(clamp(lt / .35))) * 40;
          if (kp > 0 && kp < 1) sx = 1 + .07 * Math.sin(Math.PI * kp); break;
        }
        default: sx = Math.max(.001, easeOutBack(p)); a = Math.min(1, p * 3);
      }
      if (a <= .003) continue;
      ctx.save(); ctx.translate(it.x + it.w / 2, it.y + dy); ctx.rotate(rot); ctx.scale(sx, sx); ctx.globalAlpha = a * exA; ctx.textAlign = align;
      const px = align === 'left' ? -it.w / 2 : 0;
      if (style === 'karaoke') {
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8; ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(txt, px, 0);
        if (kp > 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(-it.w / 2 - 6, -lay.fs, it.w * kp + 6, lay.fs * 2); ctx.clip();
          ctx.shadowColor = rgba(glowC, .95); ctx.shadowBlur = glow * (1 + E.bass * .5); ctx.shadowOffsetY = 0; ctx.fillStyle = '#fff'; ctx.fillText(txt, px, 0); ctx.restore();
        }
      } else {
        if (style === 'glitch') {
          const j = (lt < .5 ? (1 - lt / .5) * 24 : 0) + (E.kick > .75 ? 9 : 0);
          if (j > .5) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = 'rgba(255,40,110,.85)'; ctx.fillText(txt, px - j, (hash(Math.floor(t * 30) + i) - .5) * j * .4);
            ctx.fillStyle = 'rgba(30,230,255,.85)'; ctx.fillText(txt, px + j, (hash(Math.floor(t * 30) + i + 9) - .5) * j * .4); ctx.restore();
          }
        }
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8; ctx.fillStyle = '#fff'; ctx.fillText(txt, px, 0);
        ctx.shadowColor = rgba(glowC, .9); ctx.shadowBlur = glow * (1 + E.bass * .6); ctx.shadowOffsetY = 0; ctx.fillText(txt, px, 0);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function draw(ctx, t) {
    if (!blurCv) rebuild();
    const P = S.palette, an = S.an, k = S.seed | 0;
    const E = { bass: at(an.bass, t), kick: at(an.kick, t), mid: at(an.mid, t), full: at(an.full, t) };
    const L = S.sorted; let idx = -1;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].t <= t) { idx = i; break; }
    let style = null, imp = 0;
    if (idx >= 0 && L[idx].text && L[idx].text.trim()) {
      style = styleOf(L[idx], idx); const lt = t - L[idx].t;
      if (lt < .26 && (style === 'slam' || style === 'zoom' || style === 'glitch')) imp = (1 - lt / .26) * 16;
    }
    const sh = (E.kick > .6 ? (E.kick - .6) * 16 : 0) + imp, fr = Math.floor(t * 60);
    if (orderKey !== k) { orderKey = k; order = [0, 1, 2, 3, 4, 5].sort((a, b) => hash(a * 13.7 + k) - hash(b * 13.7 + k)); }
    ctx.save();
    ctx.fillStyle = rgb(P.dark); ctx.fillRect(0, 0, W, H);
    ctx.translate((hash(fr) - .5) * 2 * sh, (hash(fr + 5) - .5) * 2 * sh);

    // base: blurred cover
    const z = 1.3 + .06 * Math.sin(t * .25) + E.bass * .05;
    ctx.save(); ctx.translate(W / 2 + Math.sin(t * .13) * 40, H / 2 + Math.cos(t * .11) * 40); ctx.scale(z, z); ctx.globalAlpha = .8; ctx.drawImage(blurCv, -W / 2, -H / 2, W, H); ctx.restore();
    const og = ctx.createLinearGradient(0, 0, 0, H); og.addColorStop(0, 'rgba(0,0,0,.05)'); og.addColorStop(.55, 'rgba(0,0,0,.4)'); og.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = og; ctx.fillRect(-40, -40, W + 80, H + 80);

    // aurora blobs
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 4; j++) {
      const col = P.cols[j % 3], x = W / 2 + Math.sin(t * (.15 + j * .07) + j * 2 + k) * W * .5, y = H * (.25 + .5 * (j + 1) / 4) + Math.cos(t * (.1 + j * .05) + j) * 250, r = 620 + E.bass * 220;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, .34 + E.kick * .18)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();

    // scene with crossfade, rotating palette
    const segLen = 12 + (k % 5) * 2, seg = Math.floor(t / segLen), lt2 = t - seg * segLen, fade = clamp((lt2 - (segLen - 1.2)) / 1.2);
    const pal = r => [P.cols[r % 3], P.cols[(r + 1) % 3], P.cols[(r + 2) % 3]];
    SCENES[order[((seg % 6) + 6) % 6]](ctx, t, E, pal(seg), k + seg, 1 - fade);
    if (fade > 0) SCENES[order[(((seg + 1) % 6) + 6) % 6]](ctx, t, E, pal(seg + 1), k + seg + 1, fade);

    // shock rings
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 5; j++) { const p = (t * .45 + j / 5) % 1; ctx.lineWidth = 2 + (1 - p) * 10; ctx.strokeStyle = rgba(P.cols[j % 3], (1 - p) * .55 * (.35 + E.kick)); ctx.beginPath(); ctx.arc(CX, CY, CS * .55 + p * 900, 0, PI2); ctx.stroke(); }
    ctx.restore();

    // ring spectrum
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(t * .1); ctx.lineCap = 'round'; ctx.lineWidth = 10;
    const R0 = CS * .5 * 1.2, NB = 64;
    for (let i = 0; i < NB; i++) {
      const f = (i < NB / 2 ? i : NB - i) / (NB / 2), v = clamp(E.bass * (1 - f) * 1.2 + E.mid * f * 1.4) * (.5 + .5 * Math.abs(Math.sin(t * 3 + i * 1.3))), len = 14 + v * 150, an2 = i / NB * PI2;
      ctx.strokeStyle = rgba(P.cols[i % 3], .85); ctx.beginPath(); ctx.moveTo(Math.cos(an2) * R0, Math.sin(an2) * R0); ctx.lineTo(Math.cos(an2) * (R0 + len), Math.sin(an2) * (R0 + len)); ctx.stroke();
    }
    ctx.restore();

    // cover card
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(Math.sin(t * .6) * .025); const cs = 1 + E.kick * .05 + E.bass * .02; ctx.scale(cs, cs);
    ctx.shadowColor = rgba(P.cols[0], .8); ctx.shadowBlur = 90; rr(ctx, -CS / 2, -CS / 2, CS, CS, 52); ctx.fillStyle = '#000'; ctx.fill();
    ctx.shadowBlur = 0; ctx.save(); rr(ctx, -CS / 2, -CS / 2, CS, CS, 52); ctx.clip(); ctx.drawImage(coverCv, -CS / 2, -CS / 2, CS, CS); ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.25)'; rr(ctx, -CS / 2, -CS / 2, CS, CS, 52); ctx.stroke();
    if (avCv) {
      const ax = CS / 2 - 30, ay = CS / 2 - 20, ar = 105 * (1 + E.kick * .06);
      ctx.save(); ctx.translate(ax, ay); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 30; ctx.drawImage(avCv, -ar, -ar, ar * 2, ar * 2); ctx.shadowBlur = 0;
      ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, ar, 0, PI2); ctx.stroke();
      ctx.setLineDash([16, 14]); ctx.lineDashOffset = -t * 30; ctx.lineWidth = 5; ctx.strokeStyle = rgba(P.cols[1], .95); ctx.beginPath(); ctx.arc(0, 0, ar + 20, 0, PI2); ctx.stroke(); ctx.restore();
    }
    ctx.restore();

    // title / artist
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
    if (S.title) { ctx.font = `800 54px ${FONT}`; const w = ctx.measureText(S.title).width, fs = Math.min(54, 54 * 900 / Math.max(w, 1)); ctx.font = `800 ${fs}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(S.title, CX, 975); }
    if (S.artist) { ctx.font = `800 36px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fillText(S.artist, CX, 1040); }
    ctx.restore();

    if (style) drawLyric(ctx, idx, t, E, P, style);
    ctx.restore();

    // fx
    ctx.fillStyle = `rgba(255,255,255,${E.kick * .07})`; ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (range) { const f = Math.min(clamp((t - range[0]) / .4), clamp((range[1] - t) / .6)); if (f < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - f})`; ctx.fillRect(0, 0, W, H); } }
  }

  return { draw, rebuild, setRange: r => { range = r; } };
}

window.Engine = { analyze, silence, extractPalette, createRenderer, hashStr };
})();
