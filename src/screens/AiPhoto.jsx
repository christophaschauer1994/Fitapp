import { useRef, useState } from 'preact/hooks';
import { saveMeal, saveFood } from '../store';
import { Sheet, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { MEALS, sumMacros } from '../lib/food';
import { getAiConfig, setAiKey } from '../lib/aiConfig';
import { uid, num, fmt0, fmt1 } from '../lib/format';

const toEntryItem = (it) => {
  const g = Math.max(1, it.grams || 1), k = 100 / g;
  return { key: uid(), name: it.name, grams: String(Math.round(it.grams)), confidence: it.confidence,
    n: { kcal: Math.round(it.kcal * k), p: Math.round(it.protein * k * 10) / 10, c: Math.round(it.carbs * k * 10) / 10, f: Math.round(it.fat * k * 10) / 10 } };
};

export function AiPhoto({ day, meal: initMeal, onClose, onDone }) {
  const fileRef = useRef();
  const [key, setKey] = useState(getAiConfig().key);
  const [keyInput, setKeyInput] = useState('');
  const [img, setImg] = useState(null);       // {dataUrl, base64}
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [result, setResult] = useState(null); // {meal_name, notes, items:[editable]}
  const [meal, setMeal] = useState(initMeal);
  const [asFav, setAsFav] = useState(false);

  const pick = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setErr(null); setResult(null);
    const { prepareImage } = await import('../lib/ai');
    setImg(await prepareImage(f));
  };
  const analyze = async () => {
    setBusy(true); setErr(null);
    try {
      const { analyzeMeal } = await import('../lib/ai');
      const r = await analyzeMeal({ base64: img.base64, hint });
      if (!r.items.length) setErr(r.notes || 'Kein Essen erkannt.');
      else setResult({ meal_name: r.meal_name, notes: r.notes, items: r.items.map(toEntryItem) });
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const upd = (k, patch) => setResult({ ...result, items: result.items.map((i) => (i.key === k ? { ...i, ...patch } : i)) });
  // Makro-Eingabe für die ganze Menge → pro 100 g zurückrechnen
  const setTotal = (it, field, v) => {
    const g = num(it.grams) || 0, x = num(v);
    if (!(g > 0) || x == null) return;
    upd(it.key, { n: { ...it.n, [field]: Math.round((x * 1000) / g) / 10 } });
  };
  const items = result?.items.map((i) => ({ ...i, grams: num(i.grams) || 0 })) || [];
  const tot = sumMacros(items);

  const save = async () => {
    const valid = items.filter((i) => i.grams > 0 && i.name.trim());
    if (!valid.length) return showToast('Keine Lebensmittel zum Speichern');
    const base = Date.now();
    for (const [i, it] of valid.entries()) {
      await saveMeal({ id: uid(), day, t: base + i, meal, name: it.name.trim(), brand: '', grams: it.grams, n: it.n, code: null, source: 'ai', portion: false });
    }
    if (asFav) await saveFood({ id: uid(), type: 'fav', name: result.meal_name || 'KI-Mahlzeit', items: valid.map((it) => ({ name: it.name.trim(), brand: '', grams: it.grams, n: it.n, source: 'ai' })) });
    showToast('Mahlzeit gespeichert');
    onDone?.(); onClose();
  };

  if (!key) {
    return (
      <Sheet open full title="KI-Fotoerkennung" onClose={onClose}
        footer={<button class="btn primary block" disabled={keyInput.trim().length < 20} onClick={() => { setAiKey(keyInput); setKey(keyInput.trim()); }}>Schlüssel speichern</button>}>
        <p>Für die Fotoerkennung brauchst du einen eigenen <b>Claude-API-Schlüssel</b>. Abgerechnet wird nach Nutzung, meist wenige Cent pro Foto.</p>
        <ol class="steps">
          <li>Auf <b>console.anthropic.com</b> anmelden und Guthaben aufladen (z. B. 5 $).</li>
          <li>Unter „API Keys“ einen Schlüssel erstellen und kopieren.</li>
          <li>Hier einfügen.</li>
        </ol>
        <label class="field"><span>API-Schlüssel</span>
          <input type="password" autocomplete="off" placeholder="sk-ant-…" value={keyInput} onInput={(e) => setKeyInput(e.target.value)} /></label>
        <div class="muted small">Der Schlüssel wird nur auf diesem Gerät gespeichert, nicht ins Backup exportiert und nur direkt an die Claude API gesendet.</div>
      </Sheet>
    );
  }

  return (
    <Sheet open full title={result ? 'Prüfen & korrigieren' : 'Essen fotografieren'} onClose={onClose}
      footer={result
        ? <button class="btn primary block" onClick={save}><Icon name="check" size={18} /> {items.length} Einträge speichern</button>
        : img && <button class="btn primary block" disabled={busy} onClick={analyze}>{busy ? <><span class="spinner dark" /> Analysiere…</> : <><Icon name="bolt" size={18} /> Analysieren</>}</button>}>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
      {!img && (
        <button class="photo-drop" onClick={() => fileRef.current.click()}>
          <Icon name="camera" size={40} /><b>Foto aufnehmen oder wählen</b>
          <span class="muted small">Am besten von schräg oben, ganzer Teller im Bild</span>
        </button>
      )}
      {img && (
        <div class="photo-prev" onClick={() => !busy && fileRef.current.click()}>
          <img src={img.dataUrl} alt="Mahlzeit" />
          {!busy && <span class="photo-change">Anderes Foto</span>}
        </div>
      )}
      {img && !result && (
        <label class="field"><span>Hinweis (optional) – verbessert die Schätzung</span>
          <textarea class="ta" rows="2" placeholder="z. B. 2 Eier, mit Olivenöl gebraten, Skyr 0,2 %" value={hint} onInput={(e) => setHint(e.target.value)} /></label>
      )}
      {busy && <div class="muted small center">Das dauert meist 10–30 Sekunden.</div>}
      {err && <div class="note">{err}</div>}

      {result && <>
        <div class="ai-head"><div class="big-title">{result.meal_name}</div>{result.notes && <div class="muted small">{result.notes}</div>}</div>
        <div class="macro-grid">
          <div class="mg main"><b>{fmt0(tot.p)}</b><span>Protein g</span></div>
          <div class="mg"><b>{fmt0(tot.kcal)}</b><span>kcal</span></div>
          <div class="mg"><b>{fmt0(tot.c)}</b><span>Kohlenh. g</span></div>
          <div class="mg"><b>{fmt0(tot.f)}</b><span>Fett g</span></div>
        </div>
        {result.items.map((it) => {
          const g = num(it.grams) || 0, k = g / 100;
          const v = (x) => String(Math.round(x * k * 10) / 10).replace('.', ',');
          return (
            <div class="ai-item" key={it.key}>
              <div class="ai-item-top">
                <input class="ai-name" value={it.name} onInput={(e) => upd(it.key, { name: e.target.value })} />
                <span class={`conf ${it.confidence}`}>{it.confidence}</span>
                <button class="icon-btn muted" onClick={() => setResult({ ...result, items: result.items.filter((x) => x.key !== it.key) })} aria-label="Entfernen"><Icon name="trash" size={18} /></button>
              </div>
              <div class="ai-grid">
                <label><span>Gramm</span><input inputmode="decimal" value={it.grams} onInput={(e) => upd(it.key, { grams: e.target.value })} /></label>
                <label class="p"><span>Protein</span><input inputmode="decimal" key={`p${g}`} defaultValue={v(it.n.p)} onChange={(e) => setTotal(it, 'p', e.target.value)} /></label>
                <label><span>kcal</span><input inputmode="decimal" key={`k${g}`} defaultValue={String(Math.round(it.n.kcal * k))} onChange={(e) => setTotal(it, 'kcal', e.target.value)} /></label>
                <label><span>KH</span><input inputmode="decimal" key={`c${g}`} defaultValue={v(it.n.c)} onChange={(e) => setTotal(it, 'c', e.target.value)} /></label>
                <label><span>Fett</span><input inputmode="decimal" key={`f${g}`} defaultValue={v(it.n.f)} onChange={(e) => setTotal(it, 'f', e.target.value)} /></label>
              </div>
            </div>
          );
        })}
        <button class="btn ghost block" onClick={() => setResult({ ...result, items: [...result.items, { key: uid(), name: '', grams: '100', confidence: 'hoch', n: { kcal: 0, p: 0, c: 0, f: 0 } }] })}>
          <Icon name="plus" size={18} /> Lebensmittel ergänzen</button>
        <div class="muted small">Änderst du die Gramm, werden die Nährwerte mitskaliert. Nährwerte gelten für die ganze Menge.</div>
        <div class="chips scroll">{MEALS.map((x) => <button class={`chip ${x === meal ? 'on' : ''}`} onClick={() => setMeal(x)}>{x}</button>)}</div>
        <label class="toggle-row"><span>Auch als Favorit speichern</span><input type="checkbox" checked={asFav} onChange={(e) => setAsFav(e.target.checked)} /></label>
        <button class="link" onClick={() => { setResult(null); }}>Neu analysieren</button>
      </>}
    </Sheet>
  );
}
