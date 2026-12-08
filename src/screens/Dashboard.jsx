import { useMemo, useState } from 'preact/hooks';
import { settings, meals, workouts, cardio, exerciseMap, exercises, bodyweights, currentBodyweight, active, saveBodyweight, saveCardio, deleteCardio } from '../store';
import { Header, navigate, Seg, Stat, Sheet, showToast, actionSheet } from '../components/ui';
import { Icon } from '../components/Icon';
import { BodyMap } from '../components/BodyMap';
import { LineChart, BarChart, TargetBars } from '../components/Charts';
import { MUSCLES, MUSCLE_IDS } from '../data/muscles';
import { weekStreak, recommend, neglected, setsSince, weeklySeries, exerciseHistory, prLabel, cardioLegLoad } from '../lib/stats';
import { NutritionCard } from './Nutrition';
import { startWorkout } from '../lib/workout';
import { fmt0, fmt1, dateShort, dateDay, startOfWeek, isoDay, relDays, uid, num, DAY } from '../lib/format';

export function Dashboard() {
  const [range, setRange] = useState(7);
  const [bwOpen, setBwOpen] = useState(false);
  const [cardioOpen, setCardioOpen] = useState(false);
  const W = workouts.value;
  const now = Date.now();

  const rec = useMemo(() => recommend(W, cardio.value, exerciseMap.value, exercises.value), [W, cardio.value]);
  const neg = useMemo(() => neglected(W), [W]);
  const muscleData = useMemo(() => setsSince(W, now - range * DAY), [W, range]);
  const weeks = useMemo(() => weeklySeries(W, 8), [W]);
  const thisWeek = weeks[weeks.length - 1];

  const scale = range / 7;
  const heat = Object.fromEntries(MUSCLE_IDS.map((m) => [m, Math.min(1, muscleData.sets[m] / (MUSCLES[m].target * scale))]));
  const rows = MUSCLE_IDS.map((m) => ({
    label: MUSCLES[m].short, v: muscleData.sets[m] / scale, target: MUSCLES[m].target, freq: Math.round((muscleData.freq[m] / scale) * 10) / 10,
  })).sort((a, b) => b.v / b.target - a.v / a.target);

  const recentPRs = useMemo(() => W.flatMap((w) => (w.prs || []).map((p) => ({ ...p, t: w.startedAt }))).slice(0, 6), [W]);

  return (
    <div class="screen">
      <Header title="Übersicht" sub={new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)} />

      {active.value && (
        <button class="card accent-card" onClick={() => navigate('/workout')}>
          <div class="label">{active.value.editing ? 'Bearbeitung offen' : 'Training läuft'}</div><div class="big-title">{active.value.name}</div><div class="muted">Fortsetzen →</div>
        </button>
      )}

      <BackupReminder />

      <div class="stats3">
        <Stat value={weekStreak(W, cardio.value)} unit={' Wo.'} label="Serie 🔥" />
        <Stat value={thisWeek.count} label="Einheiten / Woche" />
        <Stat value={fmt1(thisWeek.volume / 1000)} unit=" t" label="Volumen" />
      </div>

      <NutritionCard onOpen={() => navigate('/food')} />

      {/* Empfehlung */}
      <div class="card rec">
        <div class="label"><Icon name="bolt" size={16} /> Empfehlung für heute</div>
        <div class="rec-title">{rec.split.name}</div>
        {rec.reasons.map((r) => <div class="rec-reason"><b>{MUSCLES[r.id].name}</b><span class="muted small">{r.text}</span></div>)}
        {rec.notes.map((n) => <div class="note">{n}</div>)}
        {rec.exercises.length > 0 && <div class="muted small rec-ex">{rec.exercises.map((id) => exerciseMap.value[id]?.name).join(' · ')}</div>}
        {rec.tired.length > 0 && <div class="muted small">Noch in Erholung: {rec.tired.map((m) => MUSCLES[m].short).join(', ')}</div>}
        <button class="btn primary block" onClick={() => {
          if (active.value && !confirm('Es läuft bereits ein Training. Verwerfen?')) return;
          startWorkout({ name: rec.split.name, exerciseIds: rec.exercises }); navigate('/workout');
        }}>Empfohlenes Training starten</button>
      </div>

      {/* Heatmap */}
      <div class="section-hdr"><h2>Muskelgruppen</h2><Seg options={[[7, '7 Tage'], [28, '4 Wochen']]} value={range} onChange={setRange} /></div>
      <div class="card">
        <BodyMap values={heat} />
        <div class="legend"><span>wenig</span><div class="legend-bar" /><span>Wochenziel erreicht</span></div>
      </div>
      <div class="card">
        <div class="tbar head"><div>{range === 7 ? 'Sätze diese 7 Tage' : 'Ø Sätze pro Woche'}</div><div /><div>Ziel</div><div>Häufigk.</div></div>
        <TargetBars rows={rows} />
      </div>

      {neg.length > 0 && (
        <div class="card warn">
          <div class="label">Vernachlässigt</div>
          {neg.map((n) => (
            <div class="neg-row"><b>{MUSCLES[n.id].name}</b>
              <span class="muted small">{n.days === Infinity ? 'noch nie trainiert' : `zuletzt ${relDays(Date.now() - n.days * DAY)}`} · Ø {fmt1(n.weekly)}/{MUSCLES[n.id].target} Sätze/Woche</span></div>
          ))}
        </div>
      )}

      {/* Historie */}
      <div class="section-hdr"><h2>Letzte Wochen</h2><button class="link" onClick={() => navigate('/history')}>Alle</button></div>
      <div class="card">
        <div class="label">Einheiten pro Woche</div>
        <BarChart bars={weeks.map((w) => ({ label: dateDay(w.t), v: w.count }))} height={110} />
        <div class="label">Volumen pro Woche (kg)</div>
        <BarChart bars={weeks.map((w) => ({ label: dateDay(w.t), v: w.volume }))} height={110} format={(v) => (v >= 1000 ? fmt1(v / 1000) + 't' : fmt0(v))} />
        <WeekDots />
      </div>

      <div class="card">
        <div class="label">Gesamtgewicht pro Einheit</div>
        <LineChart points={W.slice(0, 40).map((w) => ({ t: w.startedAt, v: w.stats.volume })).reverse()} unit=" kg" />
      </div>

      <PRSection recent={recentPRs} />

      <div class="card">
        <div class="section-hdr flat"><div class="label">Körpergewicht</div><button class="link" onClick={() => setBwOpen(true)}>+ Eintragen</button></div>
        <div class="big-num">{fmt1(currentBodyweight.value)}<small> kg</small></div>
        <LineChart points={bodyweights.value.slice(0, 90).map((b) => ({ t: b.date, v: b.kg })).reverse()} unit=" kg" decimals={1} />
      </div>

      <div class="card">
        <div class="section-hdr flat"><div class="label"><Icon name="run" size={16} /> Lauf & Rad</div><button class="link" onClick={() => setCardioOpen(true)}>+ Einheit</button></div>
        {!cardio.value.length && <div class="muted small">Trage Läufe und Radfahrten ein, damit die Empfehlung die Beinbelastung berücksichtigt.</div>}
        {cardio.value.slice(0, 6).map((c) => (
          <div class="cardio-row" onClick={() => (actionSheet.value = { actions: [{ label: 'Löschen', danger: true, onClick: () => deleteCardio(c.id) }] })}>
            <span class="cardio-type">{c.type === 'run' ? 'Lauf' : 'Rad'}</span>
            <span>{c.km ? `${fmt1(c.km)} km · ` : ''}{c.min} min · RPE {c.rpe}</span>
            <span class="muted small">{relDays(c.date)}</span>
          </div>
        ))}
        {cardio.value.length > 0 && <div class="muted small">Beinbelastung 7 Tage: ≈ {fmt0(cardio.value.filter((c) => c.date > now - 7 * DAY).reduce((s, c) => s + cardioLegLoad(c), 0))} Satz-Äquivalente</div>}
      </div>

      <BodyweightSheet open={bwOpen} onClose={() => setBwOpen(false)} />
      <CardioSheet open={cardioOpen} onClose={() => setCardioOpen(false)} />
    </div>
  );
}

function WeekDots() {
  const days = 28, start = startOfWeek(Date.now()) - 3 * 7 * DAY;
  const set = new Set(workouts.value.map((w) => isoDay(w.startedAt)));
  const cset = new Set(cardio.value.map((c) => isoDay(c.date)));
  return (
    <div class="weekdots">
      {['M', 'D', 'M', 'D', 'F', 'S', 'S'].map((d) => <div class="wd-h">{d}</div>)}
      {Array.from({ length: days }, (_, i) => {
        const t = start + i * DAY, k = isoDay(t);
        return <div class={`wd ${set.has(k) ? 'on' : ''} ${cset.has(k) ? 'cardio' : ''} ${t > Date.now() ? 'future' : ''}`} title={k} />;
      })}
    </div>
  );
}

function PRSection({ recent }) {
  const used = useMemo(() => {
    const c = {};
    workouts.value.forEach((w) => w.items.forEach((it) => (c[it.exerciseId] = (c[it.exerciseId] || 0) + 1)));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => exerciseMap.value[id]);
  }, [workouts.value]);
  const [sel, setSel] = useState(null);
  const id = sel || used[0];
  const hist = useMemo(() => (id ? exerciseHistory(id, workouts.value, exerciseMap.value) : []), [id, workouts.value]);
  if (!used.length) return null;
  const ex = exerciseMap.value[id];
  return (
    <div class="card">
      <div class="label"><Icon name="trophy" size={16} /> Rekorde & Kraftverlauf</div>
      <select class="select" value={id} onChange={(e) => setSel(e.target.value)}>
        {used.map((x) => <option value={x}>{exerciseMap.value[x].name}</option>)}
      </select>
      <div class="muted small">{ex?.bw ? 'Max. Wiederholungen / 1RM inkl. Körpergewicht' : 'Geschätztes 1RM (Epley)'}</div>
      <LineChart points={hist} unit={ex?.bw ? '' : ' kg'} decimals={1} />
      {recent.length > 0 && <div class="label">Letzte Rekorde</div>}
      {recent.map((p) => (
        <div class="pr-row sm"><div><div>{exerciseMap.value[p.exerciseId]?.name}</div><div class="muted small">{prLabel(p.type)} · {dateShort(p.t)}</div></div>
          <div class="pr-v sm">{fmt1(p.value)}<small>{p.type === 'reps' ? ' Wdh.' : ' kg'}</small></div></div>
      ))}
    </div>
  );
}

export function BodyweightSheet({ open, onClose }) {
  const [v, setV] = useState('');
  if (!open) return null;
  return (
    <Sheet open title="Körpergewicht" onClose={onClose} footer={<button class="btn primary block" onClick={async () => {
      const kg = num(v); if (!kg || kg < 20 || kg > 400) return showToast('Bitte gültiges Gewicht eingeben');
      await saveBodyweight({ id: isoDay(), date: Date.now(), kg }); setV(''); showToast('Gespeichert'); onClose();
    }}>Speichern</button>}>
      <input class="huge-in" inputmode="decimal" placeholder={fmt1(currentBodyweight.value)} value={v} onInput={(e) => setV(e.target.value)} autofocus />
      <div class="muted small center">kg · heute ({dateShort(Date.now())})</div>
    </Sheet>
  );
}

function CardioSheet({ open, onClose }) {
  const [f, setF] = useState({ type: 'run', km: '', min: '', rpe: 5, date: isoDay() });
  if (!open) return null;
  const save = async () => {
    const min = num(f.min); if (!min) return showToast('Bitte Dauer eintragen');
    const [y, m, d] = f.date.split('-').map(Number);
    const date = f.date === isoDay() ? Date.now() : new Date(y, m - 1, d, 12).getTime();
    await saveCardio({ id: uid(), type: f.type, km: num(f.km) || 0, min, rpe: f.rpe, date, source: 'manual' });
    showToast('Einheit gespeichert'); onClose();
  };
  return (
    <Sheet open title="Ausdauer-Einheit" onClose={onClose} footer={<button class="btn primary block" onClick={save}>Speichern</button>}>
      <Seg options={[['run', 'Lauf'], ['ride', 'Rad']]} value={f.type} onChange={(type) => setF({ ...f, type })} />
      <div class="grid2">
        <label class="field"><span>Distanz (km)</span><input inputmode="decimal" value={f.km} onInput={(e) => setF({ ...f, km: e.target.value })} /></label>
        <label class="field"><span>Dauer (min)</span><input inputmode="numeric" value={f.min} onInput={(e) => setF({ ...f, min: e.target.value })} /></label>
      </div>
      <label class="field"><span>Datum</span><input type="date" value={f.date} onInput={(e) => setF({ ...f, date: e.target.value })} /></label>
      <label class="field"><span>Anstrengung (RPE): <b>{f.rpe}</b> – {f.rpe <= 3 ? 'locker' : f.rpe <= 6 ? 'moderat' : f.rpe <= 8 ? 'hart' : 'maximal'}</span>
        <input type="range" min="1" max="10" value={f.rpe} onInput={(e) => setF({ ...f, rpe: +e.target.value })} /></label>
    </Sheet>
  );
}

function BackupReminder() {
  const last = settings.value.lastBackupAt;
  const has = workouts.value.length + meals.value.length >= 3;
  if (!has || (last && Date.now() - last < 14 * DAY)) return null;
  return (
    <button class="card warn backup-rem" onClick={() => navigate('/settings')}>
      <div class="label">Datensicherung</div>
      <div>{last ? `Letztes Backup ${relDays(last)}.` : 'Du hast noch kein Backup gemacht.'} Deine Daten liegen nur auf diesem iPhone – jetzt sichern →</div>
    </button>
  );
}
