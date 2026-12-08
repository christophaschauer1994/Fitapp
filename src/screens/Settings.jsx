import { useState } from 'preact/hooks';
import { settings, updateSettings, currentBodyweight, bodyweights, deleteBodyweight, customExercises, exerciseMap, init } from '../store';
import { Header, Sheet, showToast, actionSheet } from '../components/ui';
import { Icon } from '../components/Icon';
import { ACCENTS } from '../data/defaults';
import { exportAll, importAll, clearAll } from '../db';
import { BodyweightSheet } from './Dashboard';
import { ExerciseInfo, ExerciseForm } from './Exercises';
import { AI_MODELS, getAiConfig, setAiKey, setAiModel } from '../lib/aiConfig';
import { fmt1, dateShort, isoDay } from '../lib/format';

export function Settings() {
  const s = settings.value;
  const [bwOpen, setBwOpen] = useState(false);
  const [quotes, setQuotes] = useState(false);
  const [info, setInfo] = useState(null);
  const [newEx, setNewEx] = useState(false);

  const doExport = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const done = () => updateSettings({ lastBackupAt: Date.now() });
    const name = `fit-backup-${isoDay()}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Fit Backup' }); done(); showToast('Backup erstellt'); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    done();
  };
  const doImport = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const json = JSON.parse(r.result);
        if (!confirm(`Backup vom ${json.exportedAt ? dateShort(json.exportedAt) : '?'} importieren? Alle aktuellen Daten werden ersetzt.`)) return;
        await importAll(json); await init(); showToast('Backup importiert');
      } catch (err) { alert('Import fehlgeschlagen: ' + err.message); }
    };
    r.readAsText(f);
  };

  const custom = customExercises.value.filter((e) => !e.deleted);
  return (
    <div class="screen">
      <Header title="Einstellungen" />

      <div class="card">
        <div class="section-hdr flat"><div class="label">Körpergewicht</div><button class="link" onClick={() => setBwOpen(true)}>+ Eintragen</button></div>
        <div class="big-num">{fmt1(currentBodyweight.value)}<small> kg</small></div>
        <div class="muted small">Wird für das Volumen von Körpergewichtsübungen (Klimmzüge, Dips…) verwendet.</div>
        {bodyweights.value.slice(0, 5).map((b) => (
          <div class="list-row" onClick={() => (actionSheet.value = { actions: [{ label: 'Eintrag löschen', danger: true, onClick: () => deleteBodyweight(b.id) }] })}>
            <span>{dateShort(b.date)}</span><span>{fmt1(b.kg)} kg</span></div>
        ))}
      </div>

      <div class="card">
        <div class="label">Pausen-Timer</div>
        <div class="stepper big">
          <button onClick={() => updateSettings({ restSec: Math.max(15, s.restSec - 15) })}>−</button>
          <span>{Math.floor(s.restSec / 60)}:{String(s.restSec % 60).padStart(2, '0')} min</span>
          <button onClick={() => updateSettings({ restSec: s.restSec + 15 })}>+</button>
        </div>
      </div>

      <div class="card">
        <div class="label">Akzentfarbe</div>
        <div class="swatches">{ACCENTS.map((c) => <button class={`swatch ${s.accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => updateSettings({ accent: c })} aria-label={c} />)}</div>
      </div>

      <button class="card row-link" onClick={() => setQuotes(true)}><span>Motivationssprüche</span><span class="muted">{s.quotes.length} <Icon name="right" size={16} /></span></button>

      <div class="card">
        <div class="section-hdr flat"><div class="label">Eigene Übungen</div><button class="link" onClick={() => setNewEx(true)}>+ Neu</button></div>
        {!custom.length && <div class="muted small">Noch keine eigenen Übungen.</div>}
        {custom.map((e) => <div class="list-row" onClick={() => setInfo(e.id)}><span>{e.name}</span><Icon name="right" size={16} /></div>)}
      </div>

      <AiSettings />

      <div class="card">
        <div class="label">Daten & Backup</div>
        <div class="muted small">Alle Daten liegen nur auf diesem Gerät. Exportiere regelmäßig ein Backup (z. B. in iCloud Drive).
          {s.lastBackupAt ? ` Letztes Backup: ${dateShort(s.lastBackupAt)}.` : ' Noch kein Backup.'}</div>
        <button class="btn ghost block" onClick={doExport}><Icon name="download" size={18} /> Backup exportieren</button>
        <label class="btn ghost block"><Icon name="share" size={18} /> Backup importieren
          <input type="file" accept="application/json,.json" hidden onChange={doImport} /></label>
        <button class="btn ghost block danger" onClick={async () => {
          if (!confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.')) return;
          await clearAll(); await init(); showToast('Alle Daten gelöscht');
        }}><Icon name="trash" size={18} /> Alle Daten löschen</button>
      </div>
      <div class="muted small center">Fit · v0.3</div>

      <BodyweightSheet open={bwOpen} onClose={() => setBwOpen(false)} />
      <QuotesEditor open={quotes} onClose={() => setQuotes(false)} />
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
      <ExerciseForm open={newEx} onClose={() => setNewEx(false)} onSaved={() => setNewEx(false)} />
    </div>
  );
}

function QuotesEditor({ open, onClose }) {
  const [t, setT] = useState('');
  if (!open) return null;
  const q = settings.value.quotes;
  return (
    <Sheet open title="Motivationssprüche" onClose={onClose} full>
      <div class="row-gap">
        <input class="flex-in" placeholder="Neuer Spruch…" value={t} onInput={(e) => setT(e.target.value)} />
        <button class="btn primary" disabled={!t.trim()} onClick={() => { updateSettings({ quotes: [...q, t.trim()] }); setT(''); }}>+</button>
      </div>
      {q.map((x, i) => (
        <div class="list-row">
          <span>{x}</span>
          <button class="icon-btn danger" onClick={() => updateSettings({ quotes: q.filter((_, j) => j !== i) })}><Icon name="trash" size={18} /></button>
        </div>
      ))}
    </Sheet>
  );
}

function AiSettings() {
  const [cfg, setCfg] = useState(getAiConfig());
  const [k, setK] = useState('');
  const refresh = () => setCfg(getAiConfig());
  return (
    <div class="card">
      <div class="label"><Icon name="bolt" size={16} /> KI-Fotoerkennung</div>
      {cfg.key
        ? <div class="list-row"><span>API-Schlüssel: <span class="mono">…{cfg.key.slice(-4)}</span></span>
            <button class="link danger" onClick={() => { if (confirm('API-Schlüssel entfernen?')) { setAiKey(''); refresh(); } }}>Entfernen</button></div>
        : <div class="row-gap"><input class="flex-in" type="password" autocomplete="off" placeholder="sk-ant-…" value={k} onInput={(e) => setK(e.target.value)} />
            <button class="btn primary" style={{ flex: 'none' }} disabled={k.trim().length < 20} onClick={() => { setAiKey(k); setK(''); refresh(); showToast('Schlüssel gespeichert'); }}>OK</button></div>}
      <label class="field"><span>Modell</span>
        <select value={cfg.model} onChange={(e) => { setAiModel(e.target.value); refresh(); }}>
          {AI_MODELS.map(([id, l]) => <option value={id}>{l}</option>)}</select></label>
      <div class="muted small">Schlüssel von console.anthropic.com. Er bleibt nur auf diesem Gerät und ist nicht im Backup enthalten.</div>
    </div>
  );
}
