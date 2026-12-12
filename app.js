'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const S = { title: '', artist: '', lines: [], sorted: [], fps: 30, res: 1080, trimA: 0, trimB: 60, seed: 1, cover: null, avatar: null, palette: null, an: Engine.silence(), buffer: null, duration: 0, key: '' };
const aud = $('#aud');
const R = Engine.createRenderer(S);
const STYLES = [['auto', '🎲 Авто'], ['pop', 'Поп'], ['slide', 'Слайд'], ['bounce', 'Прыжок'], ['wave', 'Волна'], ['blur', 'Размытие'], ['zoom', 'Зум'], ['glitch', 'Глитч'], ['slam', 'Удар'], ['typewriter', 'Печать'], ['karaoke', 'Караоке']];

function toast(m, ms = 2800) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => e.classList.remove('on'), ms); }
const fmt = t => { if (t == null || !isFinite(t)) return ''; t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
const parseT = v => { v = String(v).trim().replace(',', '.'); if (!v) return null; if (v.includes(':')) { const [p, q] = v.split(':'); const r = (+p) * 60 + (+q); return isFinite(r) ? r : null; } const r = +v; return isFinite(r) ? r : null; };
window.addEventListener('error', e => toast('Ошибка: ' + e.message, 5000));
window.addEventListener('unhandledrejection', e => toast('Ошибка: ' + (e.reason && e.reason.message || e.reason), 5000));

/* ---------- tabs ---------- */
let tab = 'files';
function go(n) {
  tab = n;
  $$('.tab').forEach(e => e.classList.toggle('active', e.id === 'tab-' + n));
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === n));
  $('#mp').style.display = (n === 'lyrics' || n === 'preview') ? 'flex' : 'none';
  if (n === 'export' || n === 'files') aud.pause();
  const names = { files: 'Файлы', lyrics: 'Текст и тайм-коды', preview: 'Просмотр', export: 'Экспорт MP4' };
  $('#stepTitle').textContent = names[n];
}
$$('nav button').forEach(b => b.onclick = () => go(b.dataset.t));

/* ---------- save ---------- */
let saveT = null;
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(saveProject, 400); }
function saveProject(show) {
  if (!S.key) return;
  try { localStorage.setItem('lw:' + S.key, JSON.stringify({ title: S.title, artist: S.artist, lines: S.lines, fps: S.fps, res: S.res, trimA: S.trimA, trimB: S.trimB, seed: S.seed })); if (show === true) toast('💾 Проект сохранён'); } catch (e) { if (show === true) toast('Не удалось сохранить'); }
}
function loadProject() {
  let d = null; try { d = JSON.parse(localStorage.getItem('lw:' + S.key) || 'null'); } catch (e) { }
  if (d) { Object.assign(S, { title: d.title || S.title, artist: d.artist || S.artist, lines: d.lines || [], fps: d.fps || 30, res: d.res || 1080, trimA: d.trimA || 0, trimB: d.trimB || Math.min(S.duration, 60), seed: d.seed || 1 }); toast('Найден сохранённый проект — загружен'); }
  else { S.lines = []; S.trimA = 0; S.trimB = Math.min(S.duration, 60); }
  syncInputs(); resort(); renderRows(); rebuildLook();
}
function syncInputs() {
  $('#iTitle').value = S.title; $('#iArtist').value = S.artist; $('#fps').value = S.fps; $('#res').value = S.res;
  $('#trimA').value = fmt(S.trimA); $('#trimB').value = fmt(S.trimB);
}
$('#iTitle').oninput = e => { S.title = e.target.value; scheduleSave(); };
$('#iArtist').oninput = e => { S.artist = e.target.value; scheduleSave(); };
$('#fps').onchange = e => { S.fps = +e.target.value; scheduleSave(); };
$('#res').onchange = e => { S.res = +e.target.value; scheduleSave(); };
$('#trimA').onchange = e => { const v = parseT(e.target.value); S.trimA = v == null ? 0 : v; e.target.value = fmt(S.trimA); scheduleSave(); };
$('#trimB').onchange = e => { const v = parseT(e.target.value); S.trimB = v == null ? S.duration : v; e.target.value = fmt(S.trimB); scheduleSave(); };
$('#btnSave').onclick = () => saveProject(true);

/* ---------- files ---------- */
async function loadImg(f) { const im = new Image(); im.src = URL.createObjectURL(f); await im.decode(); return im; }
function rebuildLook() {
  S.palette = Engine.extractPalette(S.cover, Engine.hashStr((S.title || '') + S.seed));
  R.rebuild();
  $('#sw').innerHTML = S.palette.cols.map(c => `<i style="background:rgb(${c})"></i>`).join('');
}
$('#fTrack').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $('#tTrack').textContent = '⏳ Анализ трека…';
  try {
    aud.src = URL.createObjectURL(f);
    const ab = await f.arrayBuffer();
    S.buffer = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(ab);
    S.an = Engine.analyze(S.buffer); S.duration = S.buffer.duration; S.key = f.name + '|' + f.size;
    const base = f.name.replace(/\.[^.]+$/, '');
    if (!S.title) { const p = base.split(' - '); if (p.length > 1) { S.artist = S.artist || p[0].trim(); S.title = p.slice(1).join(' - ').trim(); } else S.title = base; }
    loadProject();
    $('#tTrack').textContent = '🎵 ' + f.name + ' · ' + fmt(S.duration);
  } catch (err) { $('#tTrack').textContent = '🎵 Выбрать трек'; toast('Не удалось прочитать трек: ' + err.message, 5000); }
};
$('#fCover').onchange = async e => { const f = e.target.files[0]; if (!f) return; S.cover = await loadImg(f); rebuildLook(); $('#tCover').textContent = '🖼 ' + f.name; };
$('#fAva').onchange = async e => { const f = e.target.files[0]; if (!f) return; S.avatar = await loadImg(f); R.rebuild(); $('#tAva').textContent = '👤 ' + f.name; };
$('#reroll').onclick = () => { S.seed = (S.seed % 9999) + 1; rebuildLook(); scheduleSave(); toast('Новая раскладка анимаций #' + S.seed); };

/* ---------- lyrics ---------- */
function resort() { S.sorted = S.lines.filter(l => l.t != null && isFinite(l.t)).sort((a, b) => a.t - b.t); scheduleSave(); }
function renderRows() {
  const box = $('#rows'); box.innerHTML = '';
  S.lines.forEach((L, i) => {
    const d = document.createElement('div'); d.className = 'row'; d.dataset.i = i;
    d.innerHTML = `<input class="tm" inputmode="decimal" placeholder="0:00.00"><button class="mini set" title="Время = текущее">⏱</button><button class="mini ply">▶</button><button class="mini del">✕</button><input class="tx" placeholder="Текст строки (пусто = пауза)"><select class="st">${STYLES.map(s => `<option value="${s[0]}">${s[1]}</option>`).join('')}</select>`;
    d.querySelector('.tm').value = fmt(L.t); d.querySelector('.tx').value = L.text || ''; d.querySelector('.st').value = L.style || 'auto';
    box.appendChild(d);
  });
  $('#cnt').textContent = S.lines.length + ' строк';
}
const rowOf = e => { const r = e.target.closest('.row'); return r ? [r, S.lines[+r.dataset.i]] : [null, null]; };
$('#rows').addEventListener('input', e => { const [r, L] = rowOf(e); if (!L) return; if (e.target.classList.contains('tm')) L.t = parseT(e.target.value); else if (e.target.classList.contains('tx')) L.text = e.target.value; resort(); });
$('#rows').addEventListener('change', e => { const [r, L] = rowOf(e); if (!L) return; if (e.target.classList.contains('st')) { L.style = e.target.value; scheduleSave(); } if (e.target.classList.contains('tm')) e.target.value = fmt(L.t); });
$('#rows').addEventListener('click', e => {
  const [r, L] = rowOf(e); if (!L) return; const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('set')) { L.t = aud.currentTime; r.querySelector('.tm').value = fmt(L.t); resort(); }
  else if (b.classList.contains('ply')) { if (L.t != null) { aud.currentTime = Math.max(0, L.t - .3); aud.play(); } }
  else if (b.classList.contains('del')) { S.lines.splice(+r.dataset.i, 1); resort(); renderRows(); }
});
$('#addLine').onclick = () => { S.lines.push({ t: S.buffer ? aud.currentTime : null, text: '', style: 'auto' }); resort(); renderRows(); const x = $$('#rows .tx'); if (x.length) x[x.length - 1].focus(); };
$('#sortLines').onclick = () => { S.lines.sort((a, b) => (a.t == null ? 1e9 : a.t) - (b.t == null ? 1e9 : b.t)); renderRows(); };
$('#clearLines').onclick = () => { if (!S.lines.length) return; $('#clrBox').classList.add('on'); };
$('#clrNo').onclick = () => $('#clrBox').classList.remove('on');
$('#clrYes').onclick = () => { S.lines = []; resort(); renderRows(); $('#clrBox').classList.remove('on'); };

// paste
$('#pasteBtn').onclick = () => { $('#pasteBox').classList.add('on'); $('#pasteTx').focus(); };
$('#pasteNo').onclick = () => $('#pasteBox').classList.remove('on');
function applyPaste(replace) {
  const out = [];
  $('#pasteTx').value.split(/\r?\n/).forEach(raw => {
    const ln = raw.trim(); if (!ln) return;
    const m = ln.match(/^\[(\d+):(\d+(?:[.,]\d+)?)\]\s*(.*)$/);
    if (m) out.push({ t: (+m[1]) * 60 + parseFloat(m[2].replace(',', '.')), text: m[3], style: 'auto' });
    else out.push({ t: null, text: ln, style: 'auto' });
  });
  S.lines = replace ? out : S.lines.concat(out); resort(); renderRows(); $('#pasteBox').classList.remove('on'); $('#pasteTx').value = '';
  toast('Добавлено строк: ' + out.length + (out.some(o => o.t == null) ? ' — теперь жми «⏱ Синхро»' : ''));
}
$('#pasteRep').onclick = () => applyPaste(true);
$('#pasteAdd').onclick = () => applyPaste(false);

// tap sync
let sy = { on: false, i: 0 };
function showSync() {
  const L = S.lines;
  $('#syPrev').textContent = (L[sy.i - 1] && L[sy.i - 1].text) || ''; $('#syCur').textContent = sy.i < L.length ? (L[sy.i].text || '(пауза)') : '✅ Готово!';
  $('#syNext').textContent = (L[sy.i + 1] && L[sy.i + 1].text) || ''; $('#syCnt').textContent = Math.min(sy.i + 1, L.length) + ' / ' + L.length;
}
$('#syncBtn').onclick = () => {
  if (!S.buffer) return toast('Сначала загрузи трек');
  if (!S.lines.length) return toast('Сначала вставь текст');
  let i = S.lines.findIndex(l => l.t == null); if (i < 0) i = 0;
  sy = { on: true, i }; const pv = S.lines[i - 1];
  aud.currentTime = Math.max(0, (pv && pv.t != null ? pv.t : 0) - 1.5); aud.play();
  $('#sync').classList.add('on'); showSync();
};
function closeSync() { sy.on = false; $('#sync').classList.remove('on'); aud.pause(); resort(); renderRows(); }
$('#tap').addEventListener('pointerdown', e => {
  e.preventDefault(); if (!sy.on) return;
  if (sy.i >= S.lines.length) return closeSync();
  S.lines[sy.i].t = Math.max(0, aud.currentTime - .08); sy.i++; showSync();
  if (sy.i >= S.lines.length) toast('Все строки отмечены — нажми ещё раз, чтобы закрыть');
});
$('#syBack').onclick = () => { if (sy.i > 0) { sy.i--; const pv = S.lines[sy.i - 1]; aud.currentTime = Math.max(0, (pv && pv.t != null ? pv.t : 0) - 1); showSync(); } };
$('#syPause').onclick = () => { aud.paused ? aud.play() : aud.pause(); };
$('#syClose').onclick = closeSync;

/* ---------- mini player + preview ---------- */
const pv = $('#pv'), pctx = pv.getContext('2d'), PS = pv.width / 1080;
let seeking = false;
$('#play').onclick = () => { if (!S.buffer) return toast('Сначала загрузи трек'); aud.paused ? aud.play() : aud.pause(); };
aud.addEventListener('play', () => $('#play').textContent = '⏸'); aud.addEventListener('pause', () => $('#play').textContent = '▶');
$('#seek').addEventListener('input', () => { seeking = true; aud.currentTime = $('#seek').value / 1000 * (S.duration || 1); });
$('#seek').addEventListener('change', () => seeking = false);
function loop() {
  const t = aud.currentTime || 0;
  if (!seeking) $('#seek').value = S.duration ? t / S.duration * 1000 : 0;
  $('#tm').textContent = fmt(t) + ' / ' + fmt(S.duration);
  if (tab === 'preview' && !exporting) { R.setRange(null); pctx.setTransform(PS, 0, 0, PS, 0, 0); R.draw(pctx, t); }
  requestAnimationFrame(loop);
}
document.fonts.load('800 40px Montserrat', 'Привет Hello').then(() => R.rebuild()).catch(() => { });

/* ---------- export ---------- */
let exporting = false, cancelFlag = false, outBlob = null;
const setProg = (p, msg) => { $('#bar').style.width = (p * 100).toFixed(1) + '%'; $('#exMsg').textContent = msg; };
$('#exCancel').onclick = () => { cancelFlag = true; };
$('#exGo').onclick = async () => {
  if (exporting) return;
  if (!S.buffer) return toast('Сначала загрузи трек');
  if (!('VideoEncoder' in window) || !('AudioEncoder' in window) || typeof Mp4Muxer === 'undefined') return toast('Этот WebView не поддерживает WebCodecs. Обнови «Android System WebView» / Chrome.', 6000);
  resort();
  exporting = true; cancelFlag = false; outBlob = null; $('#result').style.display = 'none'; $('#exCancel').style.display = 'block'; $('#exGo').disabled = true;
  let wl = null; try { wl = await navigator.wakeLock.request('screen'); } catch (e) { }
  try { await runExport(); } catch (err) { setProg(0, '❌ ' + (err && err.message || err)); toast('Ошибка экспорта: ' + (err && err.message || err), 7000); }
  try { wl && wl.release(); } catch (e) { }
  exporting = false; $('#exGo').disabled = false; $('#exCancel').style.display = 'none';
};

async function runExport() {
  const fps = +S.fps, Wd = +S.res, Hd = Math.round(Wd * 16 / 9 / 2) * 2;
  const a = Math.max(0, S.trimA), b = Math.min(S.duration, S.trimB || S.duration);
  if (b - a < 1) throw new Error('Слишком короткий отрезок (проверь «С» и «До»)');
  const cv = $('#ex'); cv.width = Wd; cv.height = Hd; const ctx = cv.getContext('2d', { alpha: false }), sc = Wd / 1080;
  await document.fonts.load('800 40px Montserrat', 'Привет Hello').catch(() => { }); R.rebuild(); R.setRange([a, b]);

  const bitrate = Wd >= 1080 ? (fps >= 60 ? 20e6 : 14e6) : (fps >= 60 ? 10e6 : 7e6);
  let vcfg = null;
  outer: for (const cd of ['avc1.64002A', 'avc1.640028', 'avc1.4D402A', 'avc1.42E02A'])
    for (const hw of ['prefer-hardware', 'no-preference']) {
      const cfg = { codec: cd, width: Wd, height: Hd, bitrate, framerate: fps, hardwareAcceleration: hw, latencyMode: 'quality', avc: { format: 'avc' } };
      const r = await VideoEncoder.isConfigSupported(cfg).catch(() => null); if (r && r.supported) { vcfg = cfg; break outer; }
    }
  if (!vcfg) throw new Error('Видеокодек H.264 не поддерживается — попробуй 720p или 30 FPS');
  let acodec = 'aac', acfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
  let ar = await AudioEncoder.isConfigSupported(acfg).catch(() => null);
  if (!ar || !ar.supported) { acodec = 'opus'; acfg = { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }; ar = await AudioEncoder.isConfigSupported(acfg).catch(() => null); if (!ar || !ar.supported) throw new Error('Аудиокодек не поддерживается на этом устройстве'); }

  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: Wd, height: Hd, frameRate: fps }, audio: { codec: acodec, numberOfChannels: 2, sampleRate: 48000 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let encErr = null;
  const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => encErr = e });
  const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => encErr = e });
  venc.configure(vcfg); aenc.configure(acfg);

  // audio
  setProg(0, 'Кодирую звук…');
  const buf = S.buffer, sr = 48000, s0 = Math.floor(a * sr), s1 = Math.min(buf.length, Math.floor(b * sr));
  const ch0 = buf.getChannelData(0), ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
  const fi = Math.floor(.03 * sr), fo = Math.floor(Math.min(.8, (b - a) / 4) * sr), len = s1 - s0;
  for (let p = s0, n = 0; p < s1; p += 4096, n++) {
    const m = Math.min(4096, s1 - p), d = new Float32Array(m * 2);
    for (let i = 0; i < m; i++) { const o = p + i - s0; let g = 1; if (o < fi) g = o / fi; else if (len - o < fo) g = (len - o) / fo; d[i] = ch0[p + i] * g; d[m + i] = ch1[p + i] * g; }
    const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round((p - s0) / sr * 1e6), data: d });
    aenc.encode(ad); ad.close();
    if (n % 40 === 0) { while (aenc.encodeQueueSize > 20) await sleep(4); await sleep(0); }
    if (encErr) throw encErr;
  }

  // video
  const total = Math.round((b - a) * fps), t0 = performance.now();
  for (let i = 0; i < total; i++) {
    if (cancelFlag) { try { venc.close(); aenc.close(); } catch (e) { } R.setRange(null); setProg(0, 'Отменено'); return; }
    if (encErr) throw encErr;
    ctx.setTransform(sc, 0, 0, sc, 0, 0); R.draw(ctx, a + i / fps);
    const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
    venc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
    if (venc.encodeQueueSize > 8) while (venc.encodeQueueSize > 3) await sleep(4);
    if (i % 3 === 0) { const el = (performance.now() - t0) / 1000, eta = i ? el / i * (total - i) : 0; setProg(i / total, `Рендер ${i + 1}/${total} кадров · осталось ~${Math.ceil(eta)} с`); await sleep(0); }
  }
  setProg(.99, 'Завершаю файл…');
  await venc.flush(); await aenc.flush(); if (encErr) throw encErr;
  muxer.finalize(); venc.close(); aenc.close(); R.setRange(null);
  outBlob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
  setProg(1, '✅ Готово · ' + (outBlob.size / 1048576).toFixed(1) + ' МБ' + (acodec === 'opus' ? ' (звук Opus)' : ''));
  $('#result').style.display = 'block'; const v = $('#resVid'); v.src = URL.createObjectURL(outBlob);
}

const fname = () => ((S.artist ? S.artist + ' - ' : '') + (S.title || 'lyric-video')).replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) + '.mp4';
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
async function writeNative(FS, name, blob, dir) {
  const CH = 3 * 1024 * 1024;
  for (let o = 0, first = true; o < blob.size; o += CH, first = false) {
    const data = await b64(blob.slice(o, o + CH));
    if (first) await FS.writeFile({ path: name, data, directory: dir, recursive: true }); else await FS.appendFile({ path: name, data, directory: dir });
  }
}
$('#shareBtn').onclick = async () => {
  if (!outBlob) return; const name = fname(), P = window.Capacitor && window.Capacitor.Plugins;
  try {
    if (P && P.Filesystem && P.Share) { toast('Готовлю файл…'); await writeNative(P.Filesystem, name, outBlob, 'CACHE'); const { uri } = await P.Filesystem.getUri({ path: name, directory: 'CACHE' }); await P.Share.share({ title: name, files: [uri], dialogTitle: 'Сохранить / отправить в TikTok' }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(outBlob); a.download = name; a.click(); }
  } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast('Не вышло: ' + (e && e.message), 5000); }
};
$('#docBtn').onclick = async () => {
  if (!outBlob) return; const name = fname(), P = window.Capacitor && window.Capacitor.Plugins;
  if (!(P && P.Filesystem)) return toast('Доступно только в приложении');
  try { try { await P.Filesystem.requestPermissions(); } catch (e) { } await writeNative(P.Filesystem, 'LyricWave/' + name, outBlob, 'DOCUMENTS'); toast('Сохранено: Documents/LyricWave/' + name, 5000); }
  catch (e) { toast('Нет доступа к папке — используй «Поделиться» → Файлы/Drive', 6000); }
};

/* ---------- init ---------- */
(function () {
  const sel = $('#res'), f = $('#fps'); sel.value = 1080; f.value = 30;
  go('files'); rebuildLook(); renderRows(); requestAnimationFrame(loop);
})();
