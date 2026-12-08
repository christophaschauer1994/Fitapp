import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/** Vollbild-Scanner. Nutzt BarcodeDetector (falls vorhanden), sonst ZXing (wird erst bei Bedarf geladen). */
export function BarcodeScanner({ onResult, onClose }) {
  const videoRef = useRef();
  const [err, setErr] = useState(null);
  const [manual, setManual] = useState('');

  useEffect(() => {
    let stop = () => {}, alive = true, done = false;
    const hit = (code) => {
      if (done || !alive) return;
      done = true; navigator.vibrate?.(60); stop(); onResult(code);
    };
    (async () => {
      try {
        if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
          if (!alive) return stream.getTracks().forEach((t) => t.stop());
          const v = videoRef.current; v.srcObject = stream; await v.play();
          const det = new window.BarcodeDetector({ formats: FORMATS });
          let raf;
          const tick = async () => {
            if (!alive || done) return;
            try { const r = await det.detect(v); if (r[0]) return hit(r[0].rawValue); } catch {}
            raf = setTimeout(tick, 120);
          };
          tick();
          stop = () => { clearTimeout(raf); stream.getTracks().forEach((t) => t.stop()); };
        } else {
          const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
          const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]], [DecodeHintType.TRY_HARDER, true]]);
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });
          if (!alive) return;
          const controls = await reader.decodeFromConstraints(
            { video: { facingMode: 'environment', width: { ideal: 1280 } } }, videoRef.current,
            (res) => res && hit(res.getText()));
          stop = () => controls.stop();
          if (!alive || done) stop();
        }
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? 'Kamerazugriff verweigert. Erlaube die Kamera in den Safari-Einstellungen.' : 'Kamera nicht verfügbar.');
      }
    })();
    return () => { alive = false; stop(); };
  }, []);

  return (
    <div class="scanner">
      <video ref={videoRef} playsinline muted autoplay class="scanner-video" />
      <div class="scanner-frame"><div class="scanner-line" /></div>
      <div class="scanner-top">
        <button class="icon-btn" onClick={onClose} aria-label="Schließen"><Icon name="x" /></button>
        <div>Barcode scannen</div><span class="icon-btn" />
      </div>
      {err && <div class="scanner-err">{err}</div>}
      <form class="scanner-manual" onSubmit={(e) => { e.preventDefault(); if (manual.trim().length >= 6) onResult(manual.trim()); }}>
        <input inputmode="numeric" placeholder="oder Nummer eintippen" value={manual} onInput={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button class="btn primary" disabled={manual.length < 6}>OK</button>
      </form>
    </div>
  );
}
