import { useState } from 'preact/hooks';
import { templates, exerciseMap, active, saveTemplate, deleteTemplate } from '../store';
import { Header, navigate, actionSheet, Sheet, showToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { ExercisePicker } from './Exercises';
import { startWorkout } from '../lib/workout';
import { uid } from '../lib/format';

export function Train() {
  const [editing, setEditing] = useState(null);
  const start = (opts) => {
    if (active.value && !confirm('Es läuft bereits ein Training. Verwerfen und neu starten?')) return;
    startWorkout(opts);
    navigate('/workout');
  };
  return (
    <div class="screen">
      <Header title="Training" />
      {active.value && (
        <button class="card accent-card" onClick={() => navigate('/workout')}>
          <div class="label">{active.value.editing ? 'Bearbeitung offen' : 'Läuft gerade'}</div>
          <div class="big-title">{active.value.name}</div>
          <div class="muted">Fortsetzen →</div>
        </button>
      )}
      <button class="btn primary block lg" onClick={() => start({ name: 'Freies Training' })}><Icon name="plus" /> Freies Training starten</button>
      <div class="section-hdr"><h2>Vorlagen</h2>
        <button class="link" onClick={() => setEditing({ id: 'tpl_' + uid(), name: '', items: [] })}>+ Neue</button></div>
      {templates.value.map((t) => (
        <div class="card tpl" onClick={() => start({ name: t.name, templateId: t.id, items: t.items })}>
          <div class="tpl-top">
            <div class="big-title">{t.name}</div>
            <button class="icon-btn" aria-label="Optionen" onClick={(e) => {
              e.stopPropagation();
              actionSheet.value = { title: t.name, actions: [
                { label: 'Bearbeiten', onClick: () => setEditing(structuredClone(t)) },
                { label: 'Duplizieren', onClick: () => saveTemplate({ ...structuredClone(t), id: 'tpl_' + uid(), name: t.name + ' (Kopie)' }) },
                { label: 'Löschen', danger: true, onClick: () => confirm(`Vorlage „${t.name}“ löschen?`) && deleteTemplate(t.id) },
              ] };
            }}><Icon name="dots" /></button>
          </div>
          <div class="muted small">{t.items.map((i) => exerciseMap.value[i.exerciseId]?.name).filter(Boolean).join(' · ')}</div>
          <div class="tpl-start">Starten <Icon name="right" size={16} /></div>
        </div>
      ))}
      {editing && <TemplateEditor tpl={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function TemplateEditor({ tpl, onClose }) {
  const [t, setT] = useState(tpl);
  const [pick, setPick] = useState(false);
  const upd = (fn) => { const c = structuredClone(t); fn(c); setT(c); };
  const save = async () => {
    if (!t.name.trim()) return showToast('Bitte einen Namen eingeben');
    await saveTemplate({ ...t, name: t.name.trim() });
    showToast('Vorlage gespeichert');
    onClose();
  };
  return (
    <Sheet open title="Vorlage" onClose={onClose} full footer={<button class="btn primary block" onClick={save}>Speichern</button>}>
      <label class="field"><span>Name</span><input value={t.name} onInput={(e) => upd((c) => (c.name = e.target.value))} placeholder="z. B. Push A" /></label>
      {t.items.map((it, i) => (
        <div class="tpl-item">
          <div class="tpl-item-name">{exerciseMap.value[it.exerciseId]?.name}</div>
          <div class="stepper">
            <button onClick={() => upd((c) => (c.items[i].sets = Math.max(1, c.items[i].sets - 1)))}>−</button>
            <span>{it.sets} Sätze</span>
            <button onClick={() => upd((c) => (c.items[i].sets += 1))}>+</button>
          </div>
          <div class="row-btns">
            <button class="icon-btn" disabled={i === 0} onClick={() => upd((c) => c.items.splice(i - 1, 0, c.items.splice(i, 1)[0]))}><Icon name="up" /></button>
            <button class="icon-btn" disabled={i === t.items.length - 1} onClick={() => upd((c) => c.items.splice(i + 1, 0, c.items.splice(i, 1)[0]))}><Icon name="down" /></button>
            <button class="icon-btn danger" onClick={() => upd((c) => c.items.splice(i, 1))}><Icon name="trash" /></button>
          </div>
        </div>
      ))}
      <button class="btn ghost block" onClick={() => setPick(true)}><Icon name="plus" size={18} /> Übung hinzufügen</button>
      <ExercisePicker open={pick} onClose={() => setPick(false)} onPick={(ids) => upd((c) => ids.forEach((id) => c.items.push({ exerciseId: id, sets: 3 })))} />
    </Sheet>
  );
}
