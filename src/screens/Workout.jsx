import { useState, useMemo } from 'preact/hooks';
import { active, workouts, exerciseMap, saveTemplate } from '../store';
import { navigate, actionSheet, useNow, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { ExercisePicker, ExerciseInfo } from './Exercises';
import { startRest } from '../components/RestTimer';
import { mutateActive, addSet, makeItem, finishActive } from '../lib/workout';
import { lastSetsFor } from '../lib/stats';
import { MUSCLES } from '../data/muscles';
import { setLabel } from './Summary';
import { clock, fmt1, relDays, uid } from '../lib/format';

export function Workout() {
  const w = active.value;
  const now = useNow(1000);
  const [pick, setPick] = useState(false);
  const [info, setInfo] = useState(null);
  if (!w) { navigate('/train', true); return null; }

  const doneSets = w.items.reduce((n, it) => n + it.sets.filter((s) => s.done && !s.warmup).length, 0);

  const finish = async () => {
    const res = await finishActive();
    if (!res) {
      if (confirm('Keine Sätze mit Wiederholungen eingetragen. Training verwerfen?')) { active.value = null; navigate('/train', true); }
      return;
    }
    navigate(`/summary/${res.id}?new=1`, true);
  };

  const menu = () => (actionSheet.value = { title: w.name, actions: [
    { label: 'Umbenennen', onClick: () => { const n = prompt('Name der Einheit', w.name); if (n) mutateActive((x) => (x.name = n.trim())); } },
    { label: 'Als Vorlage speichern', onClick: () => {
      const n = prompt('Name der Vorlage', w.name); if (!n) return;
      saveTemplate({ id: 'tpl_' + uid(), name: n.trim(), items: w.items.map((it) => ({ exerciseId: it.exerciseId, sets: Math.max(1, it.sets.filter((s) => !s.warmup).length) })) });
      showToast('Vorlage gespeichert');
    } },
    { label: 'Training verwerfen', danger: true, onClick: () => { if (confirm('Training wirklich verwerfen?')) { active.value = null; navigate('/train', true); } } },
  ] });

  return (
    <div class="screen workout">
      <header class="wo-hdr">
        <button class="icon-btn" onClick={() => navigate('/train')} aria-label="Minimieren"><Icon name="down" /></button>
        <div class="wo-hdr-mid">
          <div class="wo-name">{w.name}</div>
          <div class="wo-time">{clock((now - w.startedAt) / 1000)}</div>
        </div>
        <button class="icon-btn" onClick={menu} aria-label="Optionen"><Icon name="dots" /></button>
      </header>
      <div class="wo-sub muted small">{doneSets} Arbeitssätze erledigt</div>

      {w.items.map((it, idx) => (
        <ExerciseCard key={it.uid} item={it} idx={idx} count={w.items.length} onInfo={() => setInfo(it.exerciseId)} />
      ))}
      {!w.items.length && <div class="empty">Füge deine erste Übung hinzu.</div>}

      <div class="wo-actions">
        <button class="btn ghost block" onClick={() => setPick(true)}><Icon name="plus" size={18} /> Übung hinzufügen</button>
        <button class="btn primary block lg" onClick={finish}><Icon name="check" /> Training beenden</button>
      </div>

      <ExercisePicker open={pick} onClose={() => setPick(false)}
        onPick={(ids) => mutateActive((x) => ids.forEach((id) => x.items.push(makeItem(id))))} />
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
    </div>
  );
}

function ExerciseCard({ item, idx, count, onInfo }) {
  const ex = exerciseMap.value[item.exerciseId];
  const last = useMemo(() => lastSetsFor(item.exerciseId, workouts.value), [item.exerciseId, workouts.value]);
  const set = (sid, fn) => mutateActive((w) => { const s = w.items[idx].sets.find((x) => x.id === sid); fn(s, w.items[idx]); });
  const prevFor = (i) => last?.sets[i];

  const menu = () => (actionSheet.value = { title: ex?.name, actions: [
    { label: 'Infos & Muskeln', onClick: onInfo },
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
                if (!wasDone && (s.r !== '' || phR !== '')) startRest();
              }}><Icon name="check" stroke={3} /></button>
            </div>
          );
        })}
      </div>
      <button class="add-set" onClick={() => addSet(item.uid)}><Icon name="plus" size={16} /> Satz</button>
    </section>
  );
}
