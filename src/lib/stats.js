import { MUSCLES, MUSCLE_IDS, SPLITS, LEG_MUSCLES } from '../data/muscles';
import { num, DAY, startOfWeek } from './format';

export const e1rm = (w, r) => (r > 0 && w > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0);

// Effektives Gewicht eines Satzes (Körpergewicht + Zusatzgewicht bei bw-Übungen)
export const effWeight = (set, ex, bw) => (ex?.bw ? (bw || 0) + (set.w || 0) : set.w || 0);

export function computeStats(w, exMap) {
  let volume = 0, sets = 0;
  const muscles = {};
  for (const it of w.items) {
    const ex = exMap[it.exerciseId];
    for (const s of it.sets) {
      if (s.warmup || !(s.r > 0)) continue;
      sets++;
      volume += effWeight(s, ex, w.bodyweight) * s.r;
      for (const m of ex?.primary || []) muscles[m] = (muscles[m] || 0) + 1;
      for (const m of ex?.secondary || []) muscles[m] = (muscles[m] || 0) + 0.5;
    }
  }
  return { volume: Math.round(volume), sets, durationSec: Math.round((w.endedAt - w.startedAt) / 1000), muscles };
}

// Bestwerte einer Übung innerhalb einer Liste von Einheiten
function bests(list, exerciseId, exMap) {
  const ex = exMap[exerciseId];
  const b = { weight: 0, e1rm: 0, reps: 0, volume: 0, seen: false };
  for (const w of list) {
    for (const it of w.items) {
      if (it.exerciseId !== exerciseId) continue;
      let vol = 0;
      for (const s of it.sets) {
        if (s.warmup || !(s.r > 0)) continue;
        b.seen = true;
        const ew = effWeight(s, ex, w.bodyweight);
        if (!ex?.bw) {
          b.weight = Math.max(b.weight, s.w || 0);
          if (s.r <= 12) b.e1rm = Math.max(b.e1rm, e1rm(s.w || 0, s.r));
        } else {
          if ((s.w || 0) > 0) b.weight = Math.max(b.weight, s.w);
          if (!s.w) b.reps = Math.max(b.reps, s.r);
        }
        vol += ew * s.r;
      }
      b.volume = Math.max(b.volume, vol);
    }
  }
  return b;
}

const PR_LABEL = { weight: 'Schwerstes Gewicht', e1rm: 'Geschätztes 1RM', reps: 'Meiste Wiederholungen', volume: 'Übungsvolumen' };
export const prLabel = (t) => PR_LABEL[t];

export function detectPRs(w, allWorkouts, exMap) {
  const prev = allWorkouts.filter((x) => x.id !== w.id && x.startedAt < w.startedAt);
  const prs = [];
  for (const it of w.items) {
    const before = bests(prev, it.exerciseId, exMap);
    if (!before.seen) continue; // erstes Mal: kein Rekord-Vergleich
    const now = bests([w], it.exerciseId, exMap);
    for (const t of ['weight', 'e1rm', 'reps', 'volume']) {
      if (now[t] > 0 && now[t] > before[t] + 0.01) prs.push({ exerciseId: it.exerciseId, type: t, value: now[t], prev: before[t] });
    }
  }
  // pro Übung höchstens die zwei wichtigsten
  const seen = {};
  return prs.filter((p) => (seen[p.exerciseId] = (seen[p.exerciseId] || 0) + 1) <= 2);
}

export function lastSetsFor(exerciseId, allWorkouts, excludeId) {
  for (const w of allWorkouts) {
    if (w.id === excludeId) continue;
    const it = w.items.find((i) => i.exerciseId === exerciseId);
    if (it && it.sets.some((s) => s.r > 0)) return { date: w.startedAt, sets: it.sets.filter((s) => s.r > 0) };
  }
  return null;
}

export function exerciseHistory(exerciseId, allWorkouts, exMap) {
  const ex = exMap[exerciseId];
  const pts = [];
  for (const w of allWorkouts) {
    const it = w.items.find((i) => i.exerciseId === exerciseId);
    if (!it) continue;
    let best = 0, top = 0, reps = 0;
    for (const s of it.sets) {
      if (s.warmup || !(s.r > 0)) continue;
      best = Math.max(best, ex?.bw && !s.w ? s.r : e1rm(effWeight(s, ex, w.bodyweight), Math.min(s.r, 12)));
      top = Math.max(top, s.w || 0);
      reps = Math.max(reps, s.r);
    }
    if (best) pts.push({ t: w.startedAt, v: Math.round(best * 10) / 10, top, reps });
  }
  return pts.reverse();
}

export const setsSince = (allWorkouts, since) => {
  const m = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0]));
  const freq = Object.fromEntries(MUSCLE_IDS.map((id) => [id, 0]));
  for (const w of allWorkouts) {
    if (w.startedAt < since) continue;
    for (const [id, v] of Object.entries(w.stats?.muscles || {})) {
      m[id] += v;
      if (v >= 1) freq[id]++;
    }
  }
  return { sets: m, freq };
};

// Beinbelastung durch Ausdauer als Satz-Äquivalent
export function cardioLegLoad(c) {
  const rpe = c.rpe || 5;
  const f = c.type === 'run' ? 0.12 : 0.07;
  return (c.min || 0) * f * (rpe / 6);
}

export function lastTrained(allWorkouts, cardioList) {
  const last = {};
  for (const w of allWorkouts) {
    for (const [id, v] of Object.entries(w.stats?.muscles || {})) {
      if (v >= 1 && !(last[id] > w.startedAt)) last[id] = w.endedAt || w.startedAt;
    }
  }
  const cardioLast = {};
  for (const c of cardioList) {
    if (cardioLegLoad(c) < 3) continue;
    for (const id of ['quads', 'hamstrings', 'calves', 'glutes']) {
      if (!(cardioLast[id] > c.date)) cardioLast[id] = c.date;
    }
  }
  return { last, cardioLast };
}

export function weeklySeries(allWorkouts, weeks = 8, now = Date.now()) {
  const start = startOfWeek(now) - (weeks - 1) * 7 * DAY;
  const out = Array.from({ length: weeks }, (_, i) => ({ t: start + i * 7 * DAY, count: 0, volume: 0, sets: 0 }));
  for (const w of allWorkouts) {
    const i = Math.floor((w.startedAt - start) / (7 * DAY));
    if (i < 0 || i >= weeks) continue;
    out[i].count++;
    out[i].volume += w.stats?.volume || 0;
    out[i].sets += w.stats?.sets || 0;
  }
  return out;
}

export function neglected(allWorkouts, now = Date.now()) {
  if (allWorkouts.length < 2) return [];
  const { last } = lastTrained(allWorkouts, []);
  const { sets } = setsSince(allWorkouts, now - 28 * DAY);
  const out = [];
  for (const id of MUSCLE_IDS) {
    const weekly = sets[id] / 4;
    const days = last[id] ? (now - last[id]) / DAY : Infinity;
    const ratio = weekly / MUSCLES[id].target;
    if (days > 10 || ratio < 0.4) out.push({ id, days, weekly, ratio });
  }
  return out.sort((a, b) => a.ratio - b.ratio).slice(0, 5);
}

/**
 * Empfehlung für das nächste Training.
 * Score je Muskel aus: Defizit ggü. Wochenziel, Tage seit letztem Training, Erholungsstatus.
 * Ausdauereinheiten (Lauf/Rad) belasten die Beinmuskulatur zusätzlich.
 */
export function recommend(allWorkouts, cardioList, exMap, allExercises, now = Date.now()) {
  const { sets } = setsSince(allWorkouts, now - 7 * DAY);
  const { last, cardioLast } = lastTrained(allWorkouts, cardioList);
  const recentCardio = cardioList.filter((c) => c.date > now - 7 * DAY);
  const legLoad7 = recentCardio.reduce((s, c) => s + cardioLegLoad(c), 0);
  const notes = [];

  const muscle = {};
  for (const id of MUSCLE_IDS) {
    const M = MUSCLES[id];
    let s = sets[id];
    let lastT = last[id];
    if (LEG_MUSCLES.includes(id) && id !== 'adductors') {
      s += legLoad7 * 0.5;
      if (cardioLast[id] && !(lastT > cardioLast[id])) lastT = cardioLast[id];
    }
    const hours = lastT ? (now - lastT) / 36e5 : Infinity;
    const readiness = Math.min(1, hours / M.recovery);
    const need = Math.max(0, M.target - s) / M.target;
    const stale = Math.min(1, (hours === Infinity ? 240 : hours) / 168);
    let score = 0.6 * need + 0.4 * stale;
    if (readiness < 0.85) score *= readiness * 0.4;
    muscle[id] = { score, readiness, hours, sets: s };
  }

  const recentRunHard = cardioList.find((c) => c.date > now - 2 * DAY && cardioLegLoad(c) >= 5);
  if (recentRunHard) notes.push(`${recentRunHard.type === 'run' ? 'Lauf' : 'Radeinheit'} in den letzten 48 h – Beine noch nicht voll erholt.`);
  if (legLoad7 > 15) notes.push('Hohe Ausdauerbelastung diese Woche – Beinvolumen im Kraftraum reduzieren.');

  const scored = Object.entries(SPLITS).map(([key, sp]) => {
    const vals = sp.muscles.map((m) => muscle[m].score);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { key, ...sp, score: avg };
  }).sort((a, b) => b.score - a.score);

  // Oberkörper-Split nur, wenn Push und Pull beide ähnlich fällig sind
  let pick = scored[0];
  if (pick.key === 'upper') {
    const push = scored.find((s) => s.key === 'push'), pull = scored.find((s) => s.key === 'pull');
    if (Math.abs(push.score - pull.score) > 0.15) pick = push.score > pull.score ? push : pull;
  }

  const focus = pick.muscles
    .filter((m) => muscle[m].readiness >= 0.85)
    .sort((a, b) => muscle[b].score - muscle[a].score)
    .slice(0, 4);

  // Übungsvorschläge: bevorzugt bekannte Übungen
  const usage = {};
  allWorkouts.slice(0, 30).forEach((w, i) => w.items.forEach((it) => { usage[it.exerciseId] = (usage[it.exerciseId] || 0) + 30 - i; }));
  const chosen = [];
  for (const m of focus) {
    const cands = allExercises
      .filter((e) => e.primary.includes(m) && !chosen.includes(e.id))
      .sort((a, b) => (usage[b.id] || 0) - (usage[a.id] || 0) || a.primary.length - b.primary.length);
    const n = MUSCLES[m].target >= 8 ? 2 : 1;
    chosen.push(...cands.slice(0, n).map((e) => e.id));
  }
  // Läufer: bei Bein-Empfehlung und hoher Laufbelastung einbeinige/hüftdominante Übungen bevorzugen
  if (pick.key === 'legs' && legLoad7 > 10) notes.push('Tipp: Fokus auf Kraft (wenige Wdh.), wenig Volumen – unterstützt den Halbmarathon.');

  const reasons = focus.map((m) => {
    const d = muscle[m];
    const days = d.hours === Infinity ? null : Math.floor(d.hours / 24);
    return { id: m, text: days == null ? 'noch nie trainiert' : `${days === 0 ? 'heute' : `vor ${days} T.`} · ${Math.round(d.sets * 10) / 10}/${MUSCLES[m].target} Sätze diese Woche` };
  });

  const tired = MUSCLE_IDS.filter((m) => muscle[m].readiness < 0.85);
  return { split: pick, focus, exercises: chosen.slice(0, 6), reasons, notes, muscle, tired };
}

/** Wochen in Folge mit mindestens einer Einheit (Kraft oder Ausdauer). Laufende Woche zählt, bricht die Serie aber nicht. */
export function weekStreak(allWorkouts, cardioList, now = Date.now()) {
  const weeks = new Set([...allWorkouts.map((w) => w.startedAt), ...cardioList.map((c) => c.date)].map((t) => startOfWeek(t)));
  let wk = startOfWeek(now), n = 0;
  if (!weeks.has(wk)) wk -= 7 * DAY;
  while (weeks.has(wk)) { n++; wk = startOfWeek(wk - 3 * DAY); }
  return n;
}
