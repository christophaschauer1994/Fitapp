// Nur für Entwicklung: erzeugt Beispieldaten
import { templates, exerciseMap, workouts, saveWorkout, saveBodyweight, saveCardio } from '../store';
import { computeStats, detectPRs } from '../lib/stats';
import { uid, isoDay, DAY } from '../lib/format';

const BASE = { bench_press: 70, incline_db_press: 24, ohp: 45, lateral_raise: 10, triceps_pushdown: 30, overhead_triceps: 25,
  pull_up: 0, barbell_row: 65, lat_pulldown: 60, face_pull: 20, db_curl: 14, hammer_curl: 14, squat: 90, rdl: 80, leg_press: 160,
  leg_curl_seated: 45, standing_calf_raise: 60, hanging_leg_raise: 0 };

export async function seed(days = 35) {
  const now = Date.now();
  const tpls = ['tpl_push', 'tpl_pull', 'tpl_legs'].map((id) => templates.value.find((t) => t.id === id));
  let k = 0;
  for (let d = days; d >= 1; d--) {
    if (![1, 3, 5].includes(new Date(now - d * DAY).getDay())) continue;
    const t = tpls[k++ % 3];
    const prog = 1 + (days - d) / days * 0.08;
    const start = now - d * DAY - 3 * 3600e3;
    const w = { id: uid(), name: t.name, templateId: t.id, startedAt: start, endedAt: start + (55 + (k % 4) * 5) * 60e3, bodyweight: 78,
      items: t.items.map((it) => ({ exerciseId: it.exerciseId, sets: [
        ...(k % 2 && BASE[it.exerciseId] > 40 ? [{ w: Math.round(BASE[it.exerciseId] * 0.5), r: 10, warmup: true }] : []),
        ...Array.from({ length: it.sets }, (_, i) => ({ w: Math.round((BASE[it.exerciseId] || 0) * prog / 2.5) * 2.5, r: 10 - i, warmup: false })),
      ] })) };
    w.stats = computeStats(w, exerciseMap.value);
    w.prs = detectPRs(w, workouts.value, exerciseMap.value);
    w.quote = 'Disziplin schlägt Motivation.';
    await saveWorkout(w);
  }
  for (let d = days; d >= 0; d -= 3) await saveBodyweight({ id: isoDay(now - d * DAY), date: now - d * DAY, kg: 79 - (days - d) * 0.03 + Math.sin(d) * 0.4 });
  await saveCardio({ id: uid(), type: 'run', km: 16, min: 95, rpe: 7, date: now - 1 * DAY, source: 'manual' });
  await saveCardio({ id: uid(), type: 'run', km: 8, min: 45, rpe: 4, date: now - 4 * DAY, source: 'manual' });
  await saveCardio({ id: uid(), type: 'ride', km: 40, min: 90, rpe: 5, date: now - 6 * DAY, source: 'manual' });
}
