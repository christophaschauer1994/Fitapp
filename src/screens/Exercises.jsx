import { useMemo, useState } from 'preact/hooks';
import { exercises, exerciseMap, workouts, saveExercise } from '../store';
import { MUSCLES, MUSCLE_IDS, GROUPS } from '../data/muscles';
import { EQUIPMENT } from '../data/exercises';
import { BodyMap, exerciseValues } from '../components/BodyMap';
import { Sheet, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { LineChart } from '../components/Charts';
import { exerciseHistory } from '../lib/stats';
import { uid, fmt1, dateShort } from '../lib/format';

const musclesText = (ex) => ex.primary.map((m) => MUSCLES[m].short).join(', ');

export function ExercisePicker({ open, onClose, onPick, multi = true }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('Alle');
  const [sel, setSel] = useState([]);
  const [info, setInfo] = useState(null);
  const [create, setCreate] = useState(false);

  const recent = useMemo(() => {
    const ids = [];
    for (const w of workouts.value.slice(0, 15)) for (const it of w.items) if (!ids.includes(it.exerciseId)) ids.push(it.exerciseId);
    return ids;
  }, [workouts.value]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = exercises.value.filter((e) =>
      (group === 'Alle' || (group === 'Eigene' ? e.custom : [...e.primary].some((m) => MUSCLES[m].group === group))) &&
      (!s || e.name.toLowerCase().includes(s) || e.primary.concat(e.secondary).some((m) => MUSCLES[m].name.toLowerCase().includes(s))));
    if (!s && group === 'Alle') {
      const r = recent.map((id) => l.find((e) => e.id === id)).filter(Boolean).slice(0, 8);
      return { recent: r, all: l };
    }
    return { recent: [], all: l };
  }, [q, group, exercises.value, recent]);

  const close = () => { setSel([]); setQ(''); onClose(); };
  const tap = (id) => {
    if (!multi) { onPick([id]); close(); return; }
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const row = (e) => (
    <div class={`ex-row ${sel.includes(e.id) ? 'sel' : ''}`} onClick={() => tap(e.id)}>
      <div class="ex-row-main">
        <div class="ex-name">{e.name}</div>
        <div class="muted small">{musclesText(e)}{e.custom ? ' · eigene' : ''}</div>
      </div>
      <button class="icon-btn muted" onClick={(ev) => { ev.stopPropagation(); setInfo(e.id); }} aria-label="Info"><Icon name="info" /></button>
      {multi && <div class="checkbox">{sel.includes(e.id) && <Icon name="check" size={16} stroke={3} />}</div>}
    </div>
  );

  return (
    <Sheet open={open} onClose={close} title="Übung wählen" full
      footer={multi && <button class="btn primary block" disabled={!sel.length} onClick={() => { onPick(sel); close(); }}>
        {sel.length ? `${sel.length} Übung${sel.length > 1 ? 'en' : ''} hinzufügen` : 'Übungen auswählen'}</button>}>
      <div class="search"><Icon name="search" size={18} /><input placeholder="Suchen…" value={q} onInput={(e) => setQ(e.target.value)} /></div>
      <div class="chips scroll">
        {['Alle', ...GROUPS, 'Eigene'].map((g) => <button class={`chip ${group === g ? 'on' : ''}`} onClick={() => setGroup(g)}>{g}</button>)}
      </div>
      <button class="btn ghost block" onClick={() => setCreate(true)}><Icon name="plus" size={18} /> Eigene Übung anlegen</button>
      {list.recent.length > 0 && <><div class="label">Zuletzt</div>{list.recent.map(row)}<div class="label">Alle Übungen</div></>}
      {list.all.map(row)}
      {!list.all.length && <div class="empty">Keine Übung gefunden</div>}
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
      <ExerciseForm open={create} initialName={q} onClose={() => setCreate(false)} onSaved={(e) => { setCreate(false); tap(e.id); }} />
    </Sheet>
  );
}

export function ExerciseInfo({ id, onClose }) {
  const [edit, setEdit] = useState(false);
  const ex = id && exerciseMap.value[id];
  const hist = useMemo(() => (ex ? exerciseHistory(id, workouts.value, exerciseMap.value) : []), [id, workouts.value]);
  if (!ex) return null;
  const best = hist.reduce((a, b) => (b.v > (a?.v || 0) ? b : a), null);
  return (
    <Sheet open={!!id} onClose={onClose} title={ex.name} full>
      <div class="muted">{ex.equip}{ex.bw ? ' · Körpergewicht' : ''}</div>
      <BodyMap values={exerciseValues(ex)} />
      <div class="label">Hauptmuskeln</div>
      <div class="chips">{ex.primary.map((m) => <span class="chip on">{MUSCLES[m].name}</span>)}</div>
      {ex.secondary.length > 0 && <><div class="label">Hilfsmuskeln</div>
        <div class="chips">{ex.secondary.map((m) => <span class="chip half">{MUSCLES[m].name}</span>)}</div></>}
      {hist.length > 0 && <>
        <div class="label">{ex.bw ? 'Verlauf (Wdh. bzw. 1RM)' : 'Geschätztes 1RM'}</div>
        <div class="card"><LineChart points={hist} unit={ex.bw ? '' : ' kg'} decimals={1} />
          {best && <div class="muted small">Bestwert {fmt1(best.v)} am {dateShort(best.t)} · {hist.length} Einheiten</div>}</div>
        <div class="label">Letzte Einheiten</div>
        {recentSessions(id).map((r) => (
          <div class="list-row static"><span class="muted small">{dateShort(r.t)}</span>
            <span class="sets-inline">{r.sets.map((s) => <span class={s.warmup ? 'wu' : ''}>{ex.bw ? (s.w ? `KG+${fmt1(s.w)}` : 'KG') : fmt1(s.w)}×{s.r}</span>)}</span></div>
        ))}
      </>}
      {ex.custom && <>
        <button class="btn ghost block" onClick={() => setEdit(true)}><Icon name="edit" size={18} /> Bearbeiten</button>
        <button class="btn ghost block danger" onClick={() => { if (confirm('Übung ausblenden? Verlauf bleibt erhalten.')) { saveExercise({ ...ex, custom: undefined, deleted: true }); onClose(); } }}>
          <Icon name="trash" size={18} /> Löschen</button>
        <ExerciseForm open={edit} exercise={ex} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} />
      </>}
    </Sheet>
  );
}

export function ExerciseForm(props) {
  return props.open ? <ExerciseFormInner {...props} /> : null;
}
function ExerciseFormInner({ onClose, onSaved, exercise, initialName = '' }) {
  const [f, setF] = useState(() => (exercise ? { ...exercise } : { name: initialName, equip: 'Kurzhantel', primary: [], secondary: [], bw: false }));
  const toggle = (key, m) => {
    const other = key === 'primary' ? 'secondary' : 'primary';
    setF({ ...f, [key]: f[key].includes(m) ? f[key].filter((x) => x !== m) : [...f[key], m], [other]: f[other].filter((x) => x !== m) });
  };
  const save = async () => {
    if (!f.name.trim()) return showToast('Bitte einen Namen eingeben');
    if (!f.primary.length) return showToast('Mindestens einen Hauptmuskel wählen');
    const e = { id: f.id || 'c_' + uid(), name: f.name.trim(), equip: f.equip, primary: f.primary, secondary: f.secondary, bw: f.bw };
    await saveExercise(e);
    showToast('Übung gespeichert');
    onSaved?.(e);
  };
  return (
    <Sheet open title={exercise ? 'Übung bearbeiten' : 'Neue Übung'} onClose={onClose} full
      footer={<button class="btn primary block" onClick={save}>Speichern</button>}>
      <label class="field"><span>Name</span><input value={f.name} onInput={(e) => setF({ ...f, name: e.target.value })} placeholder="z. B. Kabelrudern einarmig" /></label>
      <label class="field"><span>Gerät</span>
        <select value={f.equip} onChange={(e) => setF({ ...f, equip: e.target.value, bw: e.target.value === 'Körpergewicht' ? true : f.bw })}>
          {EQUIPMENT.map((x) => <option>{x}</option>)}</select></label>
      <label class="toggle-row"><span>Körpergewichtsübung<div class="muted small">Volumen = Körpergewicht + Zusatzgewicht</div></span>
        <input type="checkbox" checked={f.bw} onChange={(e) => setF({ ...f, bw: e.target.checked })} /></label>
      <BodyMap values={exerciseValues(f)} compact />
      <div class="label">Hauptmuskeln</div>
      <div class="chips">{MUSCLE_IDS.map((m) => <button class={`chip ${f.primary.includes(m) ? 'on' : ''}`} onClick={() => toggle('primary', m)}>{MUSCLES[m].name}</button>)}</div>
      <div class="label">Hilfsmuskeln</div>
      <div class="chips">{MUSCLE_IDS.map((m) => <button class={`chip ${f.secondary.includes(m) ? 'half' : ''}`} onClick={() => toggle('secondary', m)}>{MUSCLES[m].name}</button>)}</div>
    </Sheet>
  );
}

function recentSessions(id) {
  const out = [];
  for (const w of workouts.value) {
    const it = w.items.find((i) => i.exerciseId === id);
    if (it) out.push({ t: w.startedAt, sets: it.sets });
    if (out.length >= 5) break;
  }
  return out;
}
