import { signal, computed, effect } from '@preact/signals';
import * as db from './db';
import { BUILTIN_EXERCISES } from './data/exercises';
import { DEFAULT_TEMPLATES, DEFAULT_SETTINGS } from './data/defaults';

export const ready = signal(false);
export const workouts = signal([]);       // abgeschlossene Einheiten, neueste zuerst
export const customExercises = signal([]);
export const templates = signal([]);
export const bodyweights = signal([]);    // {id: 'YYYY-MM-DD', date, kg}
export const cardio = signal([]);         // {id, date, type: 'run'|'ride', km, min, rpe, source}
export const settings = signal(DEFAULT_SETTINGS);
export const active = signal(null);       // laufende Einheit
export const exNotes = signal({});        // Notizen pro Übung {exerciseId: text}
export const water = signal({});          // {YYYY-MM-DD: ml}
export const meals = signal([]);          // Ernährungseinträge {id, day, t, meal, name, brand, grams, n, code, source}
export const foods = signal([]);          // {type:'food'} eigene Lebensmittel, {type:'fav'} Favoriten-Mahlzeiten

const byDateDesc = (a, b) => (b.startedAt || b.date) - (a.startedAt || a.date);

export const exerciseMap = computed(() => {
  const m = {};
  for (const e of BUILTIN_EXERCISES) m[e.id] = e;
  for (const e of customExercises.value) m[e.id] = { ...e, custom: true };
  return m;
});
export const exercises = computed(() =>
  Object.values(exerciseMap.value).filter((e) => !e.deleted).sort((a, b) => a.name.localeCompare(b.name, 'de')));

export const currentBodyweight = computed(() => {
  const list = bodyweights.value;
  return list.length ? list[0].kg : settings.value.bodyweight;
});

export async function init() {
  const [w, ex, tpl, bw, cd, kv, ml, fd] = await Promise.all(
    ['workouts', 'exercises', 'templates', 'bodyweight', 'cardio', 'kv', 'meals', 'foods'].map(db.getAll));
  const kvm = Object.fromEntries(kv.map((r) => [r.id, r]));
  if (!kvm.seeded) {
    for (const t of DEFAULT_TEMPLATES) await db.put('templates', t);
    tpl.push(...DEFAULT_TEMPLATES);
    await db.put('kv', { id: 'seeded', at: Date.now() });
  }
  workouts.value = w.sort(byDateDesc);
  customExercises.value = ex;
  templates.value = tpl.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  bodyweights.value = bw.sort((a, b) => b.date - a.date);
  cardio.value = cd.sort((a, b) => b.date - a.date);
  settings.value = { ...DEFAULT_SETTINGS, ...(kvm.settings || {}) };
  active.value = kvm.active?.workout || null;
  exNotes.value = kvm.exnotes?.map || {};
  water.value = kvm.water?.days || {};
  meals.value = ml.sort((a, b) => a.t - b.t);
  foods.value = fd;
  ready.value = true;
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

// Laufende Einheit gedrosselt sichern (überlebt Neuladen / App-Wechsel)
let activeTimer;
effect(() => {
  const a = active.value;
  if (!ready.value) return;
  clearTimeout(activeTimer);
  activeTimer = setTimeout(() => db.put('kv', { id: 'active', workout: a }), 250);
});

effect(() => {
  document.documentElement.style.setProperty('--accent', settings.value.accent);
});

function upsert(sig, store, item, sort) {
  const list = sig.value.filter((x) => x.id !== item.id);
  list.push(item);
  sig.value = sort ? list.sort(sort) : list;
  return db.put(store, item);
}
function remove(sig, store, id) {
  sig.value = sig.value.filter((x) => x.id !== id);
  return db.del(store, id);
}

export const saveWorkout = (w) => upsert(workouts, 'workouts', w, byDateDesc);
export const deleteWorkout = (id) => remove(workouts, 'workouts', id);
export const saveExercise = (e) => upsert(customExercises, 'exercises', e);
export const saveTemplate = (t) => upsert(templates, 'templates', t);
export const deleteTemplate = (id) => remove(templates, 'templates', id);
export const saveBodyweight = (b) => upsert(bodyweights, 'bodyweight', b, (a, b) => b.date - a.date);
export const deleteBodyweight = (id) => remove(bodyweights, 'bodyweight', id);
export const saveCardio = (c) => upsert(cardio, 'cardio', c, (a, b) => b.date - a.date);
export const deleteCardio = (id) => remove(cardio, 'cardio', id);
export const saveMeal = (m) => upsert(meals, 'meals', m, (a, b) => a.t - b.t);
export const deleteMeal = (id) => remove(meals, 'meals', id);
export const saveFood = (f) => upsert(foods, 'foods', f);
export const deleteFood = (id) => remove(foods, 'foods', id);
export function setExNote(id, text) {
  const map = { ...exNotes.value };
  if (text && text.trim()) map[id] = text.trim(); else delete map[id];
  exNotes.value = map;
  return db.put('kv', { id: 'exnotes', map });
}
export function addWater(day, ml) {
  const days = { ...water.value, [day]: Math.max(0, (water.value[day] || 0) + ml) };
  water.value = days;
  return db.put('kv', { id: 'water', days });
}
export function updateSettings(patch) {
  settings.value = { ...settings.value, ...patch };
  return db.put('kv', settings.value);
}
