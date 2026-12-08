import { workouts } from '../store';
import { Header, navigate } from '../components/ui';
import { Icon } from '../components/Icon';
import { MUSCLES } from '../data/muscles';
import { fmt0, duration, dateShort, startOfWeek, dateDay, DAY } from '../lib/format';
import { topMuscles } from './Summary';

export function History() {
  const groups = [];
  for (const w of workouts.value) {
    const wk = startOfWeek(w.startedAt);
    let g = groups[groups.length - 1];
    if (!g || g.wk !== wk) groups.push((g = { wk, items: [], vol: 0 }));
    g.items.push(w); g.vol += w.stats.volume;
  }
  return (
    <div class="screen">
      <Header title="Verlauf" />
      {!groups.length && <div class="empty">Noch keine Einheiten. Starte dein erstes Training!</div>}
      {groups.map((g) => (
        <>
          <div class="section-hdr"><h3>Woche {dateDay(g.wk)}–{dateDay(g.wk + 6 * DAY)}</h3>
            <span class="muted small">{g.items.length}× · {fmt0(g.vol)} kg</span></div>
          {g.items.map((w) => (
            <button class="card hist" onClick={() => navigate(`/summary/${w.id}`)}>
              <div class="hist-top"><div class="ex-name">{w.name}</div><div class="muted small">{dateShort(w.startedAt)}</div></div>
              <div class="hist-stats">
                <span><b>{fmt0(w.stats.volume)}</b> kg</span><span><b>{w.stats.sets}</b> Sätze</span><span><b>{duration(w.stats.durationSec)}</b></span>
                {w.prs?.length > 0 && <span class="acc"><Icon name="trophy" size={14} /> {w.prs.length}</span>}
              </div>
              <div class="muted small">{topMuscles(w.stats.muscles, 5).map((m) => MUSCLES[m].short).join(' · ')}</div>
            </button>
          ))}
        </>
      ))}
    </div>
  );
}
