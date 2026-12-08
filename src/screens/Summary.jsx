import { useState } from 'preact/hooks';
import { workouts, exerciseMap, settings, saveWorkout, deleteWorkout, updateSettings } from '../store';
import { Header, navigate, Sheet, Stat, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { BodyMap } from '../components/BodyMap';
import { MUSCLES } from '../data/muscles';
import { prLabel } from '../lib/stats';
import { editWorkout } from '../lib/workout';
import { active } from '../store';
import { fmt0, fmt1, duration, dateLong } from '../lib/format';

export const setLabel = (s, ex) => `${ex?.bw ? (s.w ? `KG+${fmt1(s.w)}` : 'KG') : fmt1(s.w)}×${s.r}`;

export const muscleValues = (muscles = {}) => {
  const max = Math.max(1, ...Object.values(muscles));
  return Object.fromEntries(Object.entries(muscles).map(([k, v]) => [k, v / max]));
};
export const topMuscles = (muscles = {}, n = 99) =>
  Object.entries(muscles).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);

export function Summary({ id, isNew }) {
  const w = workouts.value.find((x) => x.id === id);
  const [quoteOpen, setQuoteOpen] = useState(false);
  if (!w) return <div class="screen"><Header title="Nicht gefunden" back="/history" /></div>;
  const exMap = exerciseMap.value;
  const muscles = topMuscles(w.stats.muscles);

  return (
    <div class="screen">
      <Header title={isNew ? 'Stark gemacht!' : w.name} sub={dateLong(w.startedAt)} back={isNew ? null : '/history'}
        right={<>
          <button class="icon-btn" aria-label="Bearbeiten" onClick={() => {
            if (active.value && !active.value.editing) return alert('Es läuft gerade ein Training. Beende es zuerst.');
            editWorkout(w); navigate('/workout');
          }}><Icon name="edit" /></button>
          {!isNew && <button class="icon-btn danger" aria-label="Löschen" onClick={async () => {
            if (confirm('Diese Einheit löschen?')) { await deleteWorkout(w.id); navigate('/history', true); }
          }}><Icon name="trash" /></button>}
        </>} />

      <div class="hero-stat">
        <div class="hero-v">{fmt0(w.stats.volume)}<small> kg</small></div>
        <div class="hero-l">Gesamtgewicht bewegt</div>
      </div>
      <div class="stats3">
        <Stat value={w.stats.sets} label="Sätze" />
        <Stat value={duration(w.stats.durationSec)} label="Dauer" />
        <Stat value={w.items.length} label="Übungen" />
      </div>

      {w.prs?.length > 0 && (
        <div class="card pr-card">
          <div class="label"><Icon name="trophy" size={16} /> Neue Rekorde</div>
          {w.prs.map((p) => (
            <div class="pr-row">
              <div><div class="ex-name">{exMap[p.exerciseId]?.name}</div><div class="muted small">{prLabel(p.type)}</div></div>
              <div class="pr-v">{fmt1(p.value)}<small>{p.type === 'reps' ? ' Wdh.' : ' kg'}</small>
                <div class="muted small">vorher {fmt1(p.prev)}</div></div>
            </div>
          ))}
        </div>
      )}

      <div class="card">
        <div class="label">Trainierte Muskeln</div>
        <BodyMap values={muscleValues(w.stats.muscles)} />
        <div class="chips">{muscles.map((m) => <span class="chip on">{MUSCLES[m].short} · {fmt1(w.stats.muscles[m])}</span>)}</div>
      </div>

      <div class="card quote-card" onClick={() => setQuoteOpen(true)}>
        <div class="quote">„{w.quote || 'Tippe, um einen Spruch zu wählen'}“</div>
        <div class="muted small"><Icon name="edit" size={14} /> Spruch ändern</div>
      </div>

      <button class="btn primary block lg" onClick={() => navigate(`/share/${w.id}`)}><Icon name="camera" /> Selfie & Teilen</button>

      <div class="label">Übungen</div>
      {w.items.map((it) => (
        <div class="card sm">
          <div class="ex-name">{exMap[it.exerciseId]?.name}</div>
          <div class="sets-inline">{it.sets.map((s) => <span class={s.warmup ? 'wu' : ''}>{setLabel(s, exMap[it.exerciseId])}</span>)}</div>
        </div>
      ))}
      {isNew && <button class="btn ghost block" onClick={() => navigate('/', true)}>Fertig</button>}

      <QuoteSheet open={quoteOpen} onClose={() => setQuoteOpen(false)} value={w.quote}
        onSave={(q) => saveWorkout({ ...w, quote: q })} />
    </div>
  );
}

export function QuoteSheet({ open, onClose, value, onSave }) {
  const [text, setText] = useState(value || '');
  const quotes = settings.value.quotes;
  if (!open) return null;
  return (
    <Sheet open title="Motivationsspruch" onClose={onClose} full
      footer={<button class="btn primary block" onClick={() => { onSave(text.trim()); onClose(); }}>Übernehmen</button>}>
      <textarea class="ta" rows="3" value={text} onInput={(e) => setText(e.target.value)} placeholder="Eigener Spruch…" />
      <div class="row-gap">
        <button class="btn ghost" onClick={() => setText(quotes[Math.floor(Math.random() * quotes.length)] || '')}>Zufällig</button>
        <button class="btn ghost" disabled={!text.trim() || quotes.includes(text.trim())}
          onClick={() => { updateSettings({ quotes: [...quotes, text.trim()] }); showToast('Zur Liste hinzugefügt'); }}>Zur Liste hinzufügen</button>
      </div>
      <div class="label">Meine Sprüche</div>
      {quotes.map((q) => <button class={`list-btn ${q === text ? 'on' : ''}`} onClick={() => setText(q)}>{q}</button>)}
    </Sheet>
  );
}
