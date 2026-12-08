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
    id: a.id, name: a.name, templateId: a.templateId, startedAt: a.startedAt, endedAt: Date.now(),
    bodyweight: currentBodyweight.value, items,
  };
  w.stats = computeStats(w, exMap);
  w.prs = detectPRs(w, workouts.value, exMap);
  const q = settings.value.quotes;
  w.quote = q.length ? q[Math.floor(Math.random() * q.length)] : '';
  await saveWorkout(w);
  active.value = null;
  return w;
}
