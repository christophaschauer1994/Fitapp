import { useEffect, useRef, useState } from 'preact/hooks';
import { workouts, settings } from '../store';
import { navigate, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { BodyMap } from '../components/BodyMap';
import { MUSCLES } from '../data/muscles';
import { muscleValues, topMuscles } from './Summary';
import { fmt0, duration, dateLong } from '../lib/format';

const W = 1080, H = 1920;
const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';

function svgToImage(svgEl, accent) {
  let s = new XMLSerializer().serializeToString(svgEl)
    .replace(/var\(--accent\)/g, accent)
    .replace(/#1c1c1c/g, 'rgba(255,255,255,0.10)')
    .replace(/#2c2c2c/g, 'rgba(255,255,255,0.20)')
    .replace(/<title>[^<]*<\/title>/g, '');
  if (!s.includes('xmlns=')) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  s = s.replace('<svg', '<svg width="200" height="420"');
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  });
}

function wrap(ctx, text, maxW) {
  const words = text.split(/\s+/), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

async function buildOverlay(w, opts, figures) {
  const accent = settings.value.accent;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Verläufe für Lesbarkeit
  let g = ctx.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 360);
  g = ctx.createLinearGradient(0, 940, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,0.78)'); g.addColorStop(1, 'rgba(0,0,0,0.96)');
  ctx.fillStyle = g; ctx.fillRect(0, 940, W, H - 940);

  const M = 80;
  ctx.textBaseline = 'alphabetic';
  // Kopfzeile
  ctx.fillStyle = accent; ctx.font = `800 44px ${FONT}`;
  ctx.fillText('FIT', M, 200);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `500 34px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText(dateLong(w.startedAt), W - M, 198);
  ctx.textAlign = 'left';

  // Statistik
  const label = (t, x, y) => { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = `600 28px ${FONT}`; ctx.letterSpacing = '4px'; ctx.fillText(t, x, y); ctx.letterSpacing = '0px'; };
  label('GESAMTGEWICHT', M, 1440);
  ctx.fillStyle = accent; ctx.font = `800 150px ${FONT}`;
  const vol = fmt0(w.stats.volume);
  ctx.fillText(vol, M - 6, 1590);
  const vw = ctx.measureText(vol).width;
  ctx.font = `700 56px ${FONT}`; ctx.fillText('kg', M + vw + 14, 1590);

  const cols = [['DAUER', duration(w.stats.durationSec)], ['SÄTZE', String(w.stats.sets)], ['ÜBUNGEN', String(w.items.length)]];
  cols.forEach(([l, v], i) => {
    const x = M + i * 300;
    label(l, x, 1680);
    ctx.fillStyle = '#fff'; ctx.font = `700 64px ${FONT}`; ctx.fillText(v, x, 1752);
  });

  const mus = topMuscles(w.stats.muscles, 6).map((m) => MUSCLES[m].short);
  if (mus.length) {
    ctx.font = `500 34px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    let line = mus.join('  ·  ');
    while (ctx.measureText(line).width > W - 2 * M && mus.length > 1) { mus.pop(); line = mus.join('  ·  ') + '  …'; }
    ctx.fillText(line, M, 1830);
  }

  // Körper-Illustration
  if (opts.body && figures[0]) {
    const fw = 128, fh = fw * 2.1;
    figures.forEach((img, i) => img && ctx.drawImage(img, W - M - (2 - i) * (fw + 8) + 8, 1340, fw, fh));
  }

  // Spruch
  if (opts.quote && w.quote) {
    ctx.font = `800 66px ${FONT}`; ctx.fillStyle = '#fff';
    const lines = wrap(ctx, `„${w.quote}“`, W - 2 * M).slice(0, 4);
    const lh = 80, bottom = opts.body ? 1290 : 1350;
    lines.forEach((l, i) => ctx.fillText(l, M, bottom - (lines.length - 1 - i) * lh));
    ctx.fillStyle = accent; ctx.fillRect(M, bottom - lines.length * lh - 10, 90, 10);
  }
  return c;
}

function drawCover(ctx, src, sw, sh, mirror) {
  const s = Math.max(W / sw, H / sh), dw = sw * s, dh = sh * s;
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.restore();
}

export function Share({ id }) {
  const w = workouts.value.find((x) => x.id === id);
  const canvasRef = useRef(), videoRef = useRef(), bodyRef = useRef(), fileRef = useRef();
  const [mode, setMode] = useState('camera'); // camera | photo | black
  const [facing, setFacing] = useState('user');
  const [photo, setPhoto] = useState(null);   // Image oder Canvas (aufgenommen)
  const [opts, setOpts] = useState({ quote: true, body: true });
  const [overlay, setOverlay] = useState(null);
  const [camErr, setCamErr] = useState(null);
  const [busy, setBusy] = useState(false);

  // Overlay vorberechnen
  useEffect(() => {
    if (!w) return;
    let alive = true;
    (async () => {
      const svgs = bodyRef.current?.querySelectorAll('svg') || [];
      const figs = await Promise.all([...svgs].map((el) => svgToImage(el, settings.value.accent)));
      const ov = await buildOverlay(w, opts, figs);
      if (alive) setOverlay(ov);
    })();
    return () => { alive = false; };
  }, [w, opts.quote, opts.body]);

  // Kamera
  useEffect(() => {
    if (mode !== 'camera' || photo) return;
    let stream, alive = true;
    setCamErr(null);
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s; videoRef.current.srcObject = s; videoRef.current.play().catch(() => {});
      })
      .catch((e) => setCamErr(e.name === 'NotAllowedError' ? 'Kamerazugriff verweigert.' : 'Kamera nicht verfügbar.'));
    if (!navigator.mediaDevices) setCamErr('Kamera nicht verfügbar.');
    return () => { alive = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [mode, facing, photo]);

  // Zeichnen (live bei Kamera)
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext('2d');
    let raf;
    const draw = () => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const v = videoRef.current;
      if (photo) drawCover(ctx, photo, photo.width, photo.height, false);
      else if (mode === 'camera' && v && v.videoWidth) drawCover(ctx, v, v.videoWidth, v.videoHeight, facing === 'user');
      if (overlay) ctx.drawImage(overlay, 0, 0);
      if (mode === 'camera' && !photo) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [overlay, photo, mode, facing]);

  if (!w) return <div class="screen"><p>Einheit nicht gefunden.</p></div>;

  const capture = () => {
    const v = videoRef.current; if (!v?.videoWidth) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext('2d');
    if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    setPhoto(c);
  };
  const pickFile = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const img = new Image();
    img.onload = () => { setPhoto(img); setMode('photo'); };
    img.src = URL.createObjectURL(f);
  };
  const getBlob = () => new Promise((res) => canvasRef.current.toBlob(res, 'image/jpeg', 0.92));
  const share = async () => {
    setBusy(true);
    try {
      const blob = await getBlob();
      const file = new File([blob], `training-${w.startedAt}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
        showToast('Bild gespeichert');
      }
    } catch (e) { if (e.name !== 'AbortError') showToast('Teilen fehlgeschlagen'); }
    setBusy(false);
  };

  const live = mode === 'camera' && !photo;
  return (
    <div class="share">
      <div class="share-top">
        <button class="icon-btn" onClick={() => history.length > 1 ? history.back() : navigate(`/summary/${id}`)} aria-label="Schließen"><Icon name="x" /></button>
        <div class="chips">
          <button class={`chip ${opts.quote ? 'on' : ''}`} onClick={() => setOpts({ ...opts, quote: !opts.quote })}>Spruch</button>
          <button class={`chip ${opts.body ? 'on' : ''}`} onClick={() => setOpts({ ...opts, body: !opts.body })}>Körper</button>
        </div>
        {live ? <button class="icon-btn" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Kamera wechseln"><Icon name="flip" /></button> : <span class="icon-btn" />}
      </div>
      <div class="share-stage">
        <canvas ref={canvasRef} width={W} height={H} class="share-canvas" />
        {live && camErr && <div class="share-err">{camErr}<br /><span class="muted small">Wähle ein Foto aus der Galerie oder nutze den schwarzen Hintergrund.</span></div>}
      </div>
      <video ref={videoRef} playsinline muted autoplay class="hidden-video" />
      <div class="share-hidden" ref={bodyRef}><BodyMap values={muscleValues(w.stats.muscles)} /></div>

      <div class="share-ctrl">
        {live ? (
          <>
            <button class="round-btn" onClick={() => fileRef.current.click()} aria-label="Foto wählen"><Icon name="image" /></button>
            <button class="shutter" onClick={capture} disabled={!!camErr} aria-label="Foto aufnehmen" />
            <button class="round-btn" onClick={() => { setMode('black'); setPhoto(null); }} aria-label="Ohne Foto"><span class="black-dot" /></button>
          </>
        ) : (
          <>
            <button class="btn ghost" onClick={() => { setPhoto(null); setMode('camera'); }}><Icon name="camera" size={18} /> Neu</button>
            <button class="btn primary grow" onClick={share} disabled={busy}><Icon name="share" size={18} /> Teilen / Sichern</button>
          </>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
    </div>
  );
}
