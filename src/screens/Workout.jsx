import { useState, useMemo, useEffect } from 'preact/hooks';
import { active, workouts, exerciseMap, saveTemplate, exNotes, setExNote, settings, deleteWorkout } from '../store';
import { navigate, actionSheet, useNow, showToast, Sheet } from '../components/ui';
import { Icon } from '../components/Icon';
import { ExercisePicker, ExerciseInfo } from './Exercises';
import { startRest } from '../components/RestTimer';
import { mutateActive, addSet, makeItem, finishActive, progressionHint } from '../lib/workout';
import { lastSetsFor } from '../lib/stats';
import { MUSCLES } from '../data/muscles';
import { setLabel } from './Summary';
import { clock, fmt1, relDays, uid, num, dateShort, duration } from '../lib/format';

export function Workout() {
  const w = active.value;
  const now = useNow(1000);
  const [pick, setPick] = useState(false);
  const [info, setInfo] = useState(null);
  useWakeLock(!!w && !w.editing);
  if (!w) { navigate('/train', true); return null; }
  const editing = !!w.editing;

  const doneSets = w.items.reduce((n, it) => n + it.sets.filter((s) => s.done && !s.warmup).length, 0);

  const finish = async () => {
    const id = w.id;
    const res = await finishActive();
    if (!res) {
      if (editing) {
        if (confirm('Keine Sätze mehr übrig. Ganze Einheit löschen?')) { await deleteWorkout(id); active.value = null; navigate('/history', true); }
        return;
      }
      if (confirm('Keine Sätze mit Wiederholungen eingetragen. Training verwerfen?')) { active.value = null; navigate('/train', true); }
      return;
    }
    if (editing) { showToast('Änderungen gespeichert'); navigate(`/summary/${res.id}`, true); }
    else navigate(`/summary/${res.id}?new=1`, true);
  };

  const menu = () => (actionSheet.value = { title: w.name, actions: [
    { label: 'Umbenennen', onClick: () => { const n = prompt('Name der Einheit', w.name); if (n) mutateActive((x) => (x.name = n.trim())); } },
    { label: 'Als Vorlage speichern', onClick: () => {
      const n = prompt('Name der Vorlage', w.name); if (!n) return;
      saveTemplate({ id: 'tpl_' + uid(), name: n.trim(), items: w.items.map((it) => ({ exerciseId: it.exerciseId, sets: Math.max(1, it.sets.filter((s) => !s.warmup).length) })) });
      showToast('Vorlage gespeichert');
    } },
    ...(editing ? [{ label: 'Dauer ändern', onClick: () => {
      const m = num(prompt('Dauer in Minuten', String(Math.round((w.endedAt - w.startedAt) / 60000))));
      if (m > 0) mutateActive((x) => (x.endedAt = x.startedAt + m * 60000));
    } }] : []),
    editing
      ? { label: 'Änderungen verwerfen', danger: true, onClick: () => { const id = w.id; active.value = null; navigate(`/summary/${id}`, true); } }
      : { label: 'Training verwerfen', danger: true, onClick: () => { if (confirm('Training wirklich verwerfen?')) { active.value = null; navigate('/train', true); } } },
  ] });

  return (
    <div class="screen workout">
      <header class="wo-hdr">
        {editing ? <span class="icon-btn" /> : <button class="icon-btn" onClick={() => navigate('/train')} aria-label="Minimieren"><Icon name="down" /></button>}
        <div class="wo-hdr-mid">
          <div class="wo-name">{editing ? `Bearbeiten · ${dateShort(w.startedAt)}` : w.name}</div>
          <div class="wo-time">{editing ? duration((w.endedAt - w.startedAt) / 1000) : clock((now - w.startedAt) / 1000)}</div>
        </div>
        <button class="icon-btn" onClick={menu} aria-label="Optionen"><Icon name="dots" /></button>
      </header>
      {!editing && <div class="wo-sub muted small">{doneSets} Arbeitssätze erledigt</div>}

      {w.items.map((it, idx) => (
        <ExerciseCard key={it.uid} item={it} idx={idx} count={w.items.length} editing={editing} workoutId={w.id} onInfo={() => setInfo(it.exerciseId)} />
      ))}
      {!w.items.length && <div class="empty">Füge deine erste Übung hinzu.</div>}

      <div class="wo-actions">
        <button class="btn ghost block" onClick={() => setPick(true)}><Icon name="plus" size={18} /> Übung hinzufügen</button>
        <button class="btn primary block lg" onClick={finish}><Icon name="check" /> {editing ? 'Änderungen speichern' : 'Training beenden'}</button>
      </div>

      <ExercisePicker open={pick} onClose={() => setPick(false)}
        onPick={(ids) => mutateActive((x) => ids.forEach((id) => x.items.push(makeItem(id))))} />
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
    </div>
  );
}

function ExerciseCard({ item, idx, count, onInfo, editing, workoutId }) {
  const ex = exerciseMap.value[item.exerciseId];
  const last = useMemo(() => lastSetsFor(item.exerciseId, workouts.value.filter((x) => !editing || x.startedAt < (active.value?.startedAt || 0)), workoutId),
    [item.exerciseId, workouts.value, editing]);
  const hint = useMemo(() => (editing ? null : progressionHint(ex, last)), [ex, last, editing]);
  const note = exNotes.value[item.exerciseId];
  const [plates, setPlates] = useState(null);
  const applyHint = () => mutateActive((w) => {
    let i = 0;
    for (const s of w.items[idx].sets) {
      if (s.warmup) continue;
      const r = hint.reps[Math.min(i++, hint.reps.length - 1)];
      if (!s.done) { s.w = String(hint.w).replace('.', ','); s.r = String(r); }
    }
  });
  const set = (sid, fn) => mutateActive((w) => { const s = w.items[idx].sets.find((x) => x.id === sid); fn(s, w.items[idx]); });
  const prevFor = (i) => last?.sets[i];

  const menu = () => (actionSheet.value = { title: ex?.name, actions: [
    { label: 'Infos & Muskeln', onClick: onInfo },
    { label: note ? 'Notiz bearbeiten' : 'Notiz hinzufügen', onClick: () => { const t = prompt('Notiz zur Übung (z. B. Sitzhöhe, Griff)', note || ''); if (t !== null) setExNote(item.exerciseId, t); } },
    ...(ex?.equip === 'Langhantel' ? [{ label: 'Scheibenrechner', onClick: () => {
      const lastW = [...item.sets].reverse().find((s) => num(s.w))?.w; setPlates(num(lastW) || 60);
    } }] : []),
    ...(idx > 0 ? [{ label: 'Nach oben', onClick: () => mutateActive((w) => w.items.splice(idx - 1, 0, w.items.splice(idx, 1)[0])) }] : []),
    ...(idx < count - 1 ? [{ label: 'Nach unten', onClick: () => mutateActive((w) => w.items.splice(idx + 1, 0, w.items.splice(idx, 1)[0])) }] : []),
    { label: 'Aufwärmsatz voranstellen', onClick: () => mutateActive((w) => w.items[idx].sets.unshift({ id: uid(), w: '', r: '', warmup: true, done: false })) },
    { label: 'Übung entfernen', danger: true, onClick: () => mutateActive((w) => w.items.splice(idx, 1)) },
  ] });

  const setMenu = (s) => (actionSheet.value = { actions: [
    { label: s.warmup ? 'Als Arbeitssatz markieren' : 'Als Aufwärmsatz markieren', onClick: () => set(s.id, (x) => (x.warmup = !x.warmup)) },
    { label: 'Satz löschen', danger: true, onClick: () => mutateActive((w) => { w.items[idx].sets = w.items[idx].sets.filter((x) => x.id !== s.id); }) },
  ] });

  let work = 0;
  return (
    <section class="ex-card">
      <div class="ex-card-hdr">
        <button class="ex-card-title" onClick={onInfo}>
          <div class="ex-name lg">{ex?.name || 'Unbekannte Übung'}</div>
          <div class="muted small">{ex?.primary.map((m) => MUSCLES[m].short).join(' · ')}</div>
        </button>
        <button class="icon-btn" onClick={menu} aria-label="Übungsoptionen"><Icon name="dots" /></button>
      </div>
      {note && <button class="ex-note" onClick={() => { const t = prompt('Notiz zur Übung', note); if (t !== null) setExNote(item.exerciseId, t); }}>📝 {note}</button>}
      {hint && item.sets.some((s) => !s.warmup && !s.done) && (
        <button class="hint" onClick={applyHint}><Icon name="bolt" size={14} /> Vorschlag: {hint.text} <span class="hint-apply">Übernehmen</span></button>
      )}
      {last && (
        <div class="last">
          <span class="muted">Letztes Mal ({relDays(last.date)}):</span>{' '}
          {last.sets.map((s) => <span class={`last-set ${s.warmup ? 'wu' : ''}`}>{setLabel(s, ex)}</span>)}
        </div>
      )}
      <div class="sets">
        <div class="set-row head">
          <div>Satz</div><div>Vorher</div><div>{ex?.bw ? '+kg' : 'kg'}</div><div>Wdh.</div><div />
        </div>
        {item.sets.map((s, i) => {
          if (!s.warmup) work++;
          const p = prevFor(i);
          const phW = p ? String(p.w ?? '') : '';
          const phR = p ? String(p.r ?? '') : '';
          return (
            <div class={`set-row ${s.done ? 'done' : ''} ${s.warmup ? 'warm' : ''}`} key={s.id}>
              <button class="set-no" onClick={() => setMenu(s)}>{s.warmup ? 'W' : work}</button>
              <div class="prev">{p ? `${fmt1(p.w)}×${p.r}` : '–'}</div>
              <input class="num-in" inputmode="decimal" placeholder={phW || '0'} value={s.w}
                onInput={(e) => set(s.id, (x) => (x.w = e.target.value))} onFocus={(e) => e.target.select()} />
              <input class="num-in" inputmode="numeric" placeholder={phR || '0'} value={s.r}
                onInput={(e) => set(s.id, (x) => (x.r = e.target.value))} onFocus={(e) => e.target.select()} />
              <button class={`set-check ${s.done ? 'on' : ''}`} aria-label="Satz erledigt" onClick={() => {
                const wasDone = s.done;
                set(s.id, (x) => {
                  if (!x.done) {
                    if (x.w === '' && phW !== '') x.w = phW;
                    if (x.w === '' && ex?.bw) x.w = '0';
                    if (x.r === '' && phR !== '') x.r = phR;
                    if (x.r === '') return showToast('Bitte Wiederholungen eintragen');
                  }
                  x.done = !x.done;
                });
                if (!wasDone && !editing && (s.r !== '' || phR !== '')) startRest();
              }}><Icon name="check" stroke={3} /></button>
            </div>
          );
        })}
      </div>
      <button class="add-set" onClick={() => addSet(item.uid)}><Icon name="plus" size={16} /> Satz</button>
      {plates != null && <PlateCalc initial={plates} onClose={() => setPlates(null)} />}
    </section>
  );
}

// Bildschirm während des Trainings anlassen (wo unterstützt)
function useWakeLock(on) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock = null, alive = true;
    const req = () => navigator.wakeLock.request('screen').then((l) => { if (alive) lock = l; else l.release(); }).catch(() => {});
    const vis = () => document.visibilityState === 'visible' && req();
    req();
    document.addEventListener('visibilitychange', vis);
    return () => { alive = false; document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
  }, [on]);
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATE_COLOR = { 25: '#d33', 20: '#36c', 15: '#eb3', 10: '#3a3', 5: '#eee', 2.5: '#777', 1.25: '#aaa' };
export function platesFor(total, bar) {
  let side = (total - bar) / 2;
  if (side < 0) return null;
  const out = [];
  for (const p of PLATES) while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 1000) / 1000; }
  return { plates: out, rest: side * 2 };
}

function PlateCalc({ initial, onClose }) {
  const [v, setV] = useState(String(initial).replace('.', ','));
  const bar = settings.value.barKg ?? 20;
  const t = num(v) || 0;
  const r = platesFor(t, bar);
  return (
    <Sheet open title="Scheibenrechner" onClose={onClose}>
      <div class="amount"><input class="huge-in" inputmode="decimal" value={v} onInput={(e) => setV(e.target.value)} onFocus={(e) => e.target.select()} /><span class="amount-u">kg</span></div>
      <div class="muted small center">Stange {bar} kg · pro Seite:</div>
      {!r ? <div class="note center">Weniger als die leere Stange.</div> : (
        <>
          <div class="bar-vis">
            <div class="bar-sleeve" />
            {r.plates.map((p) => <div class="plate" style={{ height: `${36 + p * 2.6}px`, background: PLATE_COLOR[p], color: p === 5 ? '#000' : '#fff' }}>{fmt1(p)}</div>)}
          </div>
          <div class="center big-title">{r.plates.length ? r.plates.map(fmt1).join(' + ') : 'nur Stange'}</div>
          {r.rest > 0.01 && <div class="note center">{fmt1(r.rest)} kg lassen sich mit Standardscheiben nicht abbilden.</div>}
        </>
      )}
    </Sheet>
  );
}
