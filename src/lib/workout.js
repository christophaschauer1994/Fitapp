import { active, workouts, exerciseMap, currentBodyweight, saveWorkout, settings } from '../store';
import { uid, num } from './format';
import { computeStats, detectPRs, lastSetsFor } from './stats';

const newSet = (w = '', r = '', warmup = false) => ({ id: uid(), w, r, warmup, done: false });

export function makeItem(exerciseId, count = 3) {
  const last = lastSetsFor(exerciseId, workouts.value);
  const sets = last
    ? last.sets.map((s) => newSet('', '', !!s.warmup))
    : Array.from({ length: count }, () => newSet());
  while (sets.filter((s) => !s.warmup).length < count) sets.push(newSet());
  return { uid: uid(), exerciseId, sets };
}

export function startWorkout({ name = 'Training', templateId = null, exerciseIds = [], items } = {}) {
  active.value = {
    id: uid(), name, templateId, startedAt: Date.now(),
    items: items ? items.map((i) => makeItem(i.exerciseId, i.sets)) : exerciseIds.map((id) => makeItem(id)),
  };
}

/** Abgeschlossene Einheit zum Bearbeiten öffnen */
export function editWorkout(w) {
  active.value = {
    id: w.id, name: w.name, templateId: w.templateId, startedAt: w.startedAt, endedAt: w.endedAt,
    editing: true, quote: w.quote, bodyweight: w.bodyweight,
    items: w.items.map((it) => ({ uid: uid(), exerciseId: it.exerciseId,
      sets: it.sets.map((s) => ({ id: uid(), w: String(s.w ?? ''), r: String(s.r ?? ''), warmup: !!s.warmup, done: true })) })),
  };
}

const STEP = { Langhantel: 2.5, Maschine: 2.5, Kabel: 2.5, Kurzhantel: 2, Kettlebell: 4 };
/** Doppelte Progression: alle Arbeitssätze mit gleichem Gewicht und ohne Wdh.-Abfall → Gewicht erhöhen */
export function progressionHint(ex, last) {
  if (!ex || !last) return null;
  const work = last.sets.filter((s) => !s.warmup && s.r > 0);
  if (!work.length) return null;
  const w0 = work[0].w || 0, r0 = work[0].r;
  const sameW = work.every((s) => (s.w || 0) === w0);
  const held = work.every((s) => s.r >= r0);
  const reps = (d) => work.map((s) => Math.max(3, s.r + d));
  if (ex.bw && !w0) return { w: 0, reps: reps(1), text: 'je Satz 1 Wdh. mehr' };
  if (!sameW) return null;
  if (held && r0 >= 6) {
    const step = STEP[ex.equip] || 2.5, nw = Math.round((w0 + step) * 100) / 100;
    return { w: nw, reps: reps(-2), text: `${String(nw).replace('.', ',')} kg probieren (+${String(step).replace('.', ',')} kg)` };
  }
  return { w: w0, reps: reps(1), text: `${String(w0).replace('.', ',')} kg, je Satz 1 Wdh. mehr` };
}

export function mutateActive(fn) {
  const w = structuredClone(active.value);
  fn(w);
  active.value = w;
}

export function addSet(itemUid) {
  mutateActive((w) => {
    const it = w.items.find((i) => i.uid === itemUid);
    const last = it.sets[it.sets.length - 1];
    it.sets.push(newSet(last?.w ?? '', last && !last.warmup ? last.r : '', false));
  });
}

/** Schließt die laufende Einheit ab und speichert sie. Gibt die gespeicherte Einheit zurück (oder null, wenn leer). */
export async function finishActive() {
  const a = active.value;
  const exMap = exerciseMap.value;
  const items = a.items.map((it) => ({
    exerciseId: it.exerciseId,
    sets: it.sets
      .map((s) => ({ w: num(s.w) ?? 0, r: num(s.r) ?? 0, warmup: !!s.warmup }))
      .filter((s) => s.r > 0),
  })).filter((it) => it.sets.length);
  if (!items.length) return null;
  const w = {
    id: a.id, name: a.name, templateId: a.templateId, startedAt: a.startedAt, endedAt: a.editing ? a.endedAt : Date.now(),
    bodyweight: a.editing ? a.bodyweight : currentBodyweight.value, items,
  };
  w.stats = computeStats(w, exMap);
  w.prs = detectPRs(w, workouts.value, exMap);
  const q = settings.value.quotes;
  w.quote = a.editing ? a.quote : q.length ? q[Math.floor(Math.random() * q.length)] : '';
  await saveWorkout(w);
  active.value = null;
  return w;
}
