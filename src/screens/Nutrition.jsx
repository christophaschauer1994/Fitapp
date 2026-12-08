import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { water, addWater, meals, foods, settings, currentBodyweight, saveMeal, deleteMeal, saveFood, deleteFood, updateSettings } from '../store';
import { Header, Sheet, Seg, showToast, actionSheet } from '../components/ui';
import { Icon } from '../components/Icon';
import { BarChart } from '../components/Charts';
import { AiPhoto } from './AiPhoto';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { MEALS, defaultMeal, macros, sumMacros, searchFoods, lookupBarcode, foodKey } from '../lib/food';
import { uid, num, fmt0, fmt1, isoDay, DAY } from '../lib/format';

export const nutDay = signal(isoDay());
const dayLabel = (d) => {
  const today = isoDay(), y = isoDay(Date.now() - DAY);
  if (d === today) return 'Heute';
  if (d === y) return 'Gestern';
  const [a, b, c] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(a, b - 1, c));
};
const shiftDay = (d, n) => { const [a, b, c] = d.split('-').map(Number); return isoDay(new Date(a, b - 1, c + n, 12).getTime()); };

export function Ring({ value, goal, size = 150, stroke = 14, children }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, pct = goal ? Math.min(1, value / goal) : 0;
  return (
    <div class="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#222" stroke-width={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" stroke-width={stroke} stroke-linecap="round"
          stroke-dasharray={C} stroke-dashoffset={C * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .4s' }} />
      </svg>
      <div class="ring-in">{children}</div>
    </div>
  );
}

export function MacroBar({ label, v, goal, unit = 'g' }) {
  const over = v > goal * 1.05;
  return (
    <div class="mbar">
      <div class="mbar-top"><span>{label}</span><span><b>{fmt0(v)}</b><span class="muted"> / {fmt0(goal)} {unit}</span></span></div>
      <div class="mbar-track"><div class={`mbar-fill ${over ? 'over' : ''}`} style={{ width: `${Math.min(100, (v / (goal || 1)) * 100)}%` }} /></div>
    </div>
  );
}

export function Nutrition() {
  const day = nutDay.value;
  const g = { water: 2500, ...settings.value.goals };
  const entries = meals.value.filter((m) => m.day === day);
  const yday = shiftDay(day, -1);
  const tot = sumMacros(entries);
  const [add, setAdd] = useState(null);      // meal name
  const [edit, setEdit] = useState(null);    // entry
  const [goalsOpen, setGoalsOpen] = useState(false);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = shiftDay(day, i - 6);
    return { label: dayLabel(d) === 'Heute' ? 'Heute' : d.slice(8) + '.', v: Math.round(sumMacros(meals.value.filter((m) => m.day === d)).p) };
  }), [meals.value, day]);

  const pLeft = g.p - tot.p;
  const mealMenu = (meal, list) => (actionSheet.value = { title: meal, actions: [
    { label: 'Als Favorit speichern', onClick: () => {
      const name = prompt('Name des Favoriten', `${meal} ${dayLabel(day)}`.replace(' Heute', ''));
      if (!name) return;
      saveFood({ id: uid(), type: 'fav', name: name.trim(), items: list.map(({ name, brand, grams, n, code, portion }) => ({ name, brand, grams, n, code, portion })) });
      showToast('Favorit gespeichert');
    } },
    { label: `Auf ${dayLabel(shiftDay(isoDay(), 0))} kopieren`, onClick: () => {
      list.forEach((e, i) => saveMeal({ ...e, id: uid(), day: isoDay(), t: Date.now() + i }));
      showToast('Kopiert'); nutDay.value = isoDay();
    } },
    { label: 'Alle Einträge löschen', danger: true, onClick: () => confirm(`Alle Einträge von „${meal}“ löschen?`) && list.forEach((e) => deleteMeal(e.id)) },
  ] });

  return (
    <div class="screen">
      <Header title="Ernährung" right={<button class="icon-btn" onClick={() => setGoalsOpen(true)} aria-label="Ziele"><Icon name="edit" /></button>} />
      <div class="daynav">
        <button class="icon-btn" onClick={() => (nutDay.value = shiftDay(day, -1))} aria-label="Vorheriger Tag"><Icon name="left" /></button>
        <button class="daynav-l" onClick={() => (nutDay.value = isoDay())}>{dayLabel(day)}</button>
        <button class="icon-btn" disabled={day >= isoDay()} onClick={() => (nutDay.value = shiftDay(day, 1))} aria-label="Nächster Tag"><Icon name="right" /></button>
      </div>

      <div class="card nut-sum">
        <Ring value={tot.p} goal={g.p}>
          <div class="ring-v">{fmt0(tot.p)}<small>g</small></div>
          <div class="ring-l">Protein</div>
        </Ring>
        <div class="nut-side">
          <div class="nut-kcal">{fmt0(tot.kcal)}<small> / {fmt0(g.kcal)} kcal</small></div>
          <div class={`nut-left ${pLeft <= 0 ? 'ok' : ''}`}>{pLeft > 0 ? `Noch ${fmt0(pLeft)} g Protein` : 'Proteinziel erreicht ✓'}</div>
          <div class="muted small">{fmt0(Math.max(0, g.kcal - tot.kcal))} kcal übrig</div>
        </div>
      </div>
      <div class="card">
        <MacroBar label="Kalorien" v={tot.kcal} goal={g.kcal} unit="kcal" />
        <MacroBar label="Kohlenhydrate" v={tot.c} goal={g.c} />
        <MacroBar label="Fett" v={tot.f} goal={g.f} />
      </div>

      <WaterCard day={day} goal={g.water} />

      {MEALS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal);
        const ylist = list.length ? [] : meals.value.filter((e) => e.day === yday && e.meal === meal);
        const s = sumMacros(list);
        return (
          <section class="meal">
            <div class="meal-hdr">
              <div><h3>{meal}</h3>{list.length > 0 && <div class="muted small">{fmt0(s.kcal)} kcal · <span class="acc">{fmt0(s.p)} g P</span></div>}</div>
              <div class="row-btns">
                {list.length > 0 && <button class="icon-btn muted" onClick={() => mealMenu(meal, list)} aria-label="Optionen"><Icon name="dots" /></button>}
                <button class="icon-btn add-round" onClick={() => setAdd(meal)} aria-label={`${meal} hinzufügen`}><Icon name="plus" /></button>
              </div>
            </div>
            {ylist.length > 0 && (
              <button class="copy-y" onClick={() => {
                ylist.forEach((e, i) => saveMeal({ ...e, id: uid(), day, t: Date.now() + i }));
                showToast(`${meal} von gestern übernommen`);
              }}>↻ Wie gestern: {ylist.map((e) => e.name).slice(0, 3).join(', ')}{ylist.length > 3 ? ' …' : ''}</button>
            )}
            {list.map((e) => {
              const m = macros(e.n, e.grams);
              return (
                <button class="food-row" onClick={() => setEdit(e)}>
                  <div class="food-main"><div class="food-name">{e.name}</div>
                    <div class="muted small">{e.portion ? `${fmt1(e.grams / 100)} Portion${e.grams === 100 ? '' : 'en'}` : `${fmt0(e.grams)} g`}{e.brand ? ` · ${e.brand}` : ''}{e.source === 'ai' ? ' · KI' : ''}</div></div>
                  <div class="food-mac"><b class="acc">{fmt1(m.p)} g P</b><span class="muted small">{fmt0(m.kcal)} kcal</span></div>
                </button>
              );
            })}
          </section>
        );
      })}

      <div class="card">
        <div class="label">Protein – letzte 7 Tage (Ziel {g.p} g)</div>
        <BarChart bars={week} height={110} />
        <WeekAvg day={day} />
      </div>

      <button class="fab" onClick={() => setAdd(defaultMeal())} aria-label="Lebensmittel hinzufügen"><Icon name="plus" size={28} stroke={2.6} /></button>

      {add && <AddFood day={day} meal={add} onClose={() => setAdd(null)} />}
      {edit && <AmountSheet food={edit} entry={edit} onClose={() => setEdit(null)} />}
      {goalsOpen && <GoalsSheet onClose={() => setGoalsOpen(false)} />}
    </div>
  );
}

/* ---------- Hinzufügen ---------- */
function AddFood({ day, meal: initialMeal, onClose }) {
  const [tab, setTab] = useState('search');
  const [meal, setMeal] = useState(initialMeal);
  const [q, setQ] = useState('');
  const [res, setRes] = useState({ loading: false, items: [], err: null, q: '' });
  const [pick, setPick] = useState(null);
  const [scan, setScan] = useState(false);
  const [manual, setManual] = useState(null);
  const [ai, setAi] = useState(false);
  const [quick, setQuick] = useState(false);
  const abort = useRef();

  const recent = useMemo(() => {
    const seen = new Set(), out = [];
    for (let i = meals.value.length - 1; i >= 0 && out.length < 40; i--) {
      const e = meals.value[i], k = foodKey(e);
      if (seen.has(k)) continue; seen.add(k); out.push(e);
    }
    return out;
  }, [meals.value]);
  const own = foods.value.filter((f) => f.type === 'food');
  const favs = foods.value.filter((f) => f.type === 'fav');

  const s = q.trim().toLowerCase();
  const localHits = s ? [...own, ...recent].filter((f, i, a) => f.name.toLowerCase().includes(s) && a.findIndex((x) => foodKey(x) === foodKey(f)) === i).slice(0, 6) : [];

  const runSearch = async (term) => {
    term = term.trim();
    if (term.length < 2) return;
    abort.current?.abort();
    const ac = (abort.current = new AbortController());
    setRes({ loading: true, items: [], err: null, q: term });
    try {
      const items = await searchFoods(term, ac.signal);
      if (!ac.signal.aborted) setRes({ loading: false, items, err: null, q: term });
    } catch (e) {
      if (e.name !== 'AbortError') setRes({ loading: false, items: [], err: navigator.onLine ? e.message || 'Suche fehlgeschlagen' : 'Keine Internetverbindung', q: term });
    }
  };
  // Open Food Facts erlaubt nur wenige Suchanfragen pro Minute → großzügig entprellen
  useEffect(() => {
    if (tab !== 'search' || s.length < 3) return;
    const t = setTimeout(() => runSearch(q), 900);
    return () => clearTimeout(t);
  }, [q, tab]);

  const onBarcode = async (code) => {
    setScan(false);
    const local = [...own, ...recent].find((f) => f.code === code);
    if (local) return setPick(local);
    showToast('Suche Produkt…');
    try {
      const p = await lookupBarcode(code);
      if (p) setPick(p);
      else if (confirm(`Produkt ${code} nicht in Open Food Facts gefunden. Manuell anlegen?`)) setManual({ code });
    } catch (e) { alert('Abfrage fehlgeschlagen: ' + e.message); }
  };

  const addFav = (fav) => {
    fav.items.forEach((it, i) => saveMeal({ ...it, id: uid(), day, meal, t: Date.now() + i, source: it.source || 'fav' }));
    showToast(`${fav.name} hinzugefügt`); onClose();
  };

  const row = (f) => (
    <button class="food-row" onClick={() => setPick(f)}>
      {f.image ? <img class="food-img" src={f.image} alt="" loading="lazy" /> : <div class="food-img ph"><Icon name="food" size={18} /></div>}
      <div class="food-main"><div class="food-name">{f.name}</div><div class="muted small">{f.brand || (f.source === 'manual' ? 'Eigenes' : '')}</div></div>
      <div class="food-mac"><b class="acc">{fmt1(f.n.p)} g P</b><span class="muted small">{fmt0(f.n.kcal)} kcal/{f.portion ? 'Port.' : '100g'}</span></div>
    </button>
  );

  return (
    <Sheet open full title="Hinzufügen" onClose={onClose}>
      <div class="chips scroll">{MEALS.map((m) => <button class={`chip ${m === meal ? 'on' : ''}`} onClick={() => setMeal(m)}>{m}</button>)}</div>
      <div class="add-actions">
        <button class="btn ai-btn" onClick={() => setAi(true)}><Icon name="camera" size={20} /> Foto (KI)</button>
        <button class="btn" onClick={() => setScan(true)}><Icon name="barcode" size={20} /> Scannen</button>
        <button class="btn" onClick={() => setManual({})}><Icon name="edit" size={18} /> Lebensmittel anlegen</button>
        <button class="btn" onClick={() => setQuick(true)}><Icon name="bolt" size={18} /> Schnelleintrag</button>
      </div>
      <Seg options={[['search', 'Suche'], ['recent', 'Zuletzt'], ['fav', `Favoriten${favs.length ? ` (${favs.length})` : ''}`]]} value={tab} onChange={setTab} />

      {tab === 'search' && <>
        <form class="search" onSubmit={(e) => { e.preventDefault(); runSearch(q); e.target.querySelector('input').blur(); }}>
          <Icon name="search" size={18} />
          <input type="search" enterkeyhint="search" placeholder="z. B. Skyr, Haferflocken…" value={q} onInput={(e) => setQ(e.target.value)} />
        </form>
        {localHits.length > 0 && <><div class="label">Bereits verwendet</div>{localHits.map(row)}</>}
        {res.loading && <div class="empty small"><span class="spinner" /> Suche in Open Food Facts…</div>}
        {res.err && <div class="note">{res.err}</div>}
        {!res.loading && res.items.length > 0 && <div class="label">Open Food Facts</div>}
        {!res.loading && res.items.map(row)}
        {!res.loading && !res.err && res.q && !res.items.length && <div class="empty small">Nichts gefunden für „{res.q}“.<br /><button class="link" onClick={() => setManual({ name: res.q })}>Manuell anlegen</button></div>}
        {!s && own.length > 0 && <><div class="label">Eigene Lebensmittel</div>{own.map((f) => (
          <div class="swipe-row">{row(f)}<button class="icon-btn muted" onClick={() => confirm(`„${f.name}“ löschen?`) && deleteFood(f.id)}><Icon name="trash" size={18} /></button></div>
        ))}</>}
      </>}

      {tab === 'recent' && (recent.length ? recent.map((e) => row(e)) : <div class="empty">Noch keine Einträge.</div>)}

      {tab === 'fav' && <>
        {!favs.length && <div class="empty small">Noch keine Favoriten. Speichere eine Mahlzeit über das ⋯-Menü in der Tagesübersicht.</div>}
        {favs.map((f) => {
          const m = sumMacros(f.items);
          return (
            <div class="card sm fav" onClick={() => addFav(f)}>
              <div class="hist-top"><div class="ex-name">{f.name}</div>
                <button class="icon-btn muted" onClick={(e) => { e.stopPropagation(); actionSheet.value = { title: f.name, actions: [
                  { label: 'Umbenennen', onClick: () => { const n = prompt('Name', f.name); if (n) saveFood({ ...f, name: n.trim() }); } },
                  { label: 'Löschen', danger: true, onClick: () => deleteFood(f.id) }] }; }}><Icon name="dots" /></button></div>
              <div class="muted small">{f.items.map((i) => i.name).join(' · ')}</div>
              <div class="small"><b class="acc">{fmt0(m.p)} g Protein</b> · {fmt0(m.kcal)} kcal</div>
            </div>
          );
        })}
      </>}

      {pick && <AmountSheet food={pick} day={day} meal={meal} onClose={() => setPick(null)} onSaved={onClose} />}
      {quick && <QuickAdd day={day} meal={meal} onClose={() => setQuick(false)} onDone={onClose} />}
      {ai && <AiPhoto day={day} meal={meal} onClose={() => setAi(false)} onDone={onClose} />}
      {scan && <BarcodeScanner onResult={onBarcode} onClose={() => setScan(false)} />}
      {manual && <ManualFood init={manual} onClose={() => setManual(null)} onCreated={(f) => { setManual(null); setPick(f); }} />}
    </Sheet>
  );
}

/* ---------- Menge wählen / Eintrag bearbeiten ---------- */
export function AmountSheet({ food, entry, day, meal: initMeal, onClose, onSaved }) {
  const isPortion = !!food.portion;
  const [grams, setGrams] = useState(String(isPortion ? (entry ? entry.grams / 100 : 1) : entry ? entry.grams : food.serving || 100).replace('.', ','));
  const [meal, setMeal] = useState(entry?.meal || initMeal || defaultMeal());
  const g = (num(grams) || 0) * (isPortion ? 100 : 1);
  const m = macros(food.n, g);
  const presets = isPortion ? [] : [...new Set([food.serving, 50, 100, 150, 200, 250].filter(Boolean))].slice(0, 5);

  const save = async () => {
    if (!(g > 0)) return showToast('Bitte Menge eingeben');
    const base = entry || { id: uid(), day, t: Date.now() };
    const { name, brand, n, code, source, serving, image } = food;
    await saveMeal({ ...base, name, brand: brand || '', n, code: code || null, source: source || 'off', serving: serving || null, image: image || null, grams: g, meal, portion: isPortion });
    showToast(entry ? 'Gespeichert' : 'Hinzugefügt');
    onClose(); onSaved?.();
  };

  return (
    <Sheet open title={food.name} onClose={onClose}
      footer={<div class="row-gap">
        {entry && <button class="btn ghost danger" style={{ flex: 'none' }} onClick={async () => { await deleteMeal(entry.id); onClose(); }}><Icon name="trash" size={18} /></button>}
        <button class="btn primary block" onClick={save}>{entry ? 'Speichern' : 'Hinzufügen'}</button></div>}>
      {food.brand && <div class="muted">{food.brand}</div>}
      <div class="amount">
        <input class="huge-in" inputmode="decimal" value={grams} onInput={(e) => setGrams(e.target.value)} onFocus={(e) => e.target.select()} />
        <span class="amount-u">{isPortion ? 'Port.' : 'g'}</span>
      </div>
      <div class="chips center-chips">{presets.map((p) => <button class={`chip ${g === p ? 'on' : ''}`} onClick={() => setGrams(String(p))}>{p === food.serving ? `Portion ${p} g` : `${p} g`}</button>)}</div>
      <div class="macro-grid">
        <div class="mg main"><b>{fmt1(m.p)}</b><span>Protein g</span></div>
        <div class="mg"><b>{fmt0(m.kcal)}</b><span>kcal</span></div>
        <div class="mg"><b>{fmt1(m.c)}</b><span>Kohlenh. g</span></div>
        <div class="mg"><b>{fmt1(m.f)}</b><span>Fett g</span></div>
      </div>
      <div class="muted small center">pro {isPortion ? 'Portion' : '100 g'}: {fmt0(food.n.kcal)} kcal · P {fmt1(food.n.p)} · K {fmt1(food.n.c)} · F {fmt1(food.n.f)}</div>
      <div class="chips scroll">{MEALS.map((x) => <button class={`chip ${x === meal ? 'on' : ''}`} onClick={() => setMeal(x)}>{x}</button>)}</div>
    </Sheet>
  );
}

/* ---------- Eigenes Lebensmittel ---------- */
function ManualFood({ init, onClose, onCreated }) {
  const [f, setF] = useState({ name: init.name || '', brand: '', kcal: '', p: '', c: '', f: '', basis: '100', grams: '', ...init });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return showToast('Bitte Namen eingeben');
    const v = { kcal: num(f.kcal) || 0, p: num(f.p) || 0, c: num(f.c) || 0, f: num(f.f) || 0 };
    if (!v.kcal && !v.p) return showToast('Bitte Nährwerte eingeben');
    let n = v, serving = null;
    if (f.basis === 'portion') {
      const g = num(f.grams);
      if (!(g > 0)) return showToast('Bitte Portionsgröße in g angeben');
      n = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round((x * 1000) / g) / 10]));
      serving = g;
    }
    // kcal aus Makros ableiten, wenn leer
    if (!n.kcal) n.kcal = Math.round(n.p * 4 + n.c * 4 + n.f * 9);
    const food = { id: uid(), type: 'food', name: f.name.trim(), brand: f.brand.trim(), n, serving, code: f.code || null, source: 'manual' };
    await saveFood(food);
    onCreated(food);
  };
  return (
    <Sheet open full title="Eigenes Lebensmittel" onClose={onClose} footer={<button class="btn primary block" onClick={save}>Weiter</button>}>
      {f.code && <div class="muted small">Barcode {f.code}</div>}
      <label class="field"><span>Name</span><input value={f.name} onInput={set('name')} placeholder="z. B. Protein-Porridge" /></label>
      <label class="field"><span>Marke (optional)</span><input value={f.brand} onInput={set('brand')} /></label>
      <Seg options={[['100', 'pro 100 g'], ['portion', 'pro Portion']]} value={f.basis} onChange={(basis) => setF({ ...f, basis })} />
      {f.basis === 'portion' && <label class="field"><span>Portionsgröße (g)</span><input inputmode="decimal" value={f.grams} onInput={set('grams')} /></label>}
      <div class="grid2">
        <label class="field"><span>Protein (g)</span><input inputmode="decimal" value={f.p} onInput={set('p')} /></label>
        <label class="field"><span>Kalorien (kcal)</span><input inputmode="decimal" value={f.kcal} onInput={set('kcal')} placeholder="auto" /></label>
        <label class="field"><span>Kohlenhydrate (g)</span><input inputmode="decimal" value={f.c} onInput={set('c')} /></label>
        <label class="field"><span>Fett (g)</span><input inputmode="decimal" value={f.f} onInput={set('f')} /></label>
      </div>
      <div class="muted small">Wird unter „Eigene Lebensmittel“ gespeichert und ist bei der Suche sofort auffindbar.</div>
    </Sheet>
  );
}

/* ---------- Ziele ---------- */
function GoalsSheet({ onClose }) {
  const bw = currentBodyweight.value;
  const [g, setG] = useState(Object.fromEntries(Object.entries(settings.value.goals).map(([k, v]) => [k, String(v)])));
  const v = { kcal: num(g.kcal) || 0, p: num(g.p) || 0, f: num(g.f) || 0, water: num(g.water) || 2500 };
  const carbs = Math.max(0, Math.round((v.kcal - v.p * 4 - v.f * 9) / 4));
  const set = (k) => (e) => setG({ ...g, [k]: e.target.value });
  return (
    <Sheet open full title="Tagesziele" onClose={onClose}
      footer={<button class="btn primary block" onClick={() => { updateSettings({ goals: { ...v, c: carbs } }); showToast('Ziele gespeichert'); onClose(); }}>Speichern</button>}>
      <label class="field"><span>Kalorien (kcal)</span><input inputmode="numeric" value={g.kcal} onInput={set('kcal')} /></label>
      <label class="field"><span>Protein (g) · {fmt1(v.p / bw)} g/kg Körpergewicht</span><input inputmode="numeric" value={g.p} onInput={set('p')} /></label>
      <div class="chips">{[1.6, 1.8, 2.0, 2.2].map((x) => <button class="chip" onClick={() => setG({ ...g, p: String(Math.round(x * bw)) })}>{x} g/kg = {Math.round(x * bw)} g</button>)}</div>
      <label class="field"><span>Fett (g)</span><input inputmode="numeric" value={g.f} onInput={set('f')} /></label>
      <label class="field"><span>Wasser (ml)</span><input inputmode="numeric" value={g.water ?? '2500'} onInput={set('water')} /></label>
      <div class="card sm"><div class="label">Kohlenhydrate (Rest)</div><div class="big-num">{carbs}<small> g</small></div>
        <div class="muted small">Aus Kalorien minus Protein und Fett. Für das Halbmarathon-Training sind ausreichend Kohlenhydrate wichtig – an langen Lauftagen ruhig die Kalorien erhöhen.</div></div>
    </Sheet>
  );
}

/* ---------- Kompakt-Karte fürs Dashboard ---------- */
export function NutritionCard({ onOpen }) {
  const g = settings.value.goals;
  const tot = sumMacros(meals.value.filter((m) => m.day === isoDay()));
  return (
    <button class="card nut-sum" onClick={onOpen}>
      <Ring value={tot.p} goal={g.p} size={96} stroke={10}><div class="ring-v sm">{fmt0(tot.p)}<small>g</small></div></Ring>
      <div class="nut-side">
        <div class="label"><Icon name="food" size={16} /> Ernährung heute</div>
        <div class="small">Protein <b>{fmt0(tot.p)}</b> / {g.p} g</div>
        <div class="small muted">{fmt0(tot.kcal)} / {fmt0(g.kcal)} kcal</div>
      </div>
    </button>
  );
}

/* ---------- Wasser ---------- */
function WaterCard({ day, goal }) {
  const ml = water.value[day] || 0;
  const glasses = Math.min(12, Math.max(8, Math.ceil(goal / 250)));
  const full = Math.floor(ml / 250);
  return (
    <div class="card water">
      <div class="section-hdr flat">
        <div class="label">💧 Wasser</div>
        <div class="small"><b>{fmt1(ml / 1000)}</b><span class="muted"> / {fmt1(goal / 1000)} l</span></div>
      </div>
      <div class="glasses" style={{ gridTemplateColumns: `repeat(${Math.min(glasses, 12)}, 1fr)` }}>
        {Array.from({ length: glasses }, (_, i) => (
          <button class={`glass ${i < full ? 'on' : ''}`} aria-label={i < full ? 'Glas entfernen' : 'Glas hinzufügen'}
            onClick={() => addWater(day, i < full ? -250 : 250)} />
        ))}
      </div>
      <div class="row-gap">
        <button class="btn ghost" onClick={() => addWater(day, 250)}>+ 250 ml</button>
        <button class="btn ghost" onClick={() => addWater(day, 500)}>+ 0,5 l</button>
        <button class="btn ghost" disabled={!ml} onClick={() => addWater(day, -250)}>− 250 ml</button>
      </div>
    </div>
  );
}

/* ---------- Wochenschnitt ---------- */
function WeekAvg({ day }) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(day, -i));
  const per = days.map((d) => meals.value.filter((m) => m.day === d)).filter((l) => l.length);
  if (per.length < 2) return null;
  const s = per.map(sumMacros);
  const avg = (k) => s.reduce((a, x) => a + x[k], 0) / s.length;
  return <div class="muted small">Ø an {per.length} erfassten Tagen: <b class="acc">{fmt0(avg('p'))} g Protein</b> · {fmt0(avg('kcal'))} kcal · {fmt0(avg('c'))} g KH · {fmt0(avg('f'))} g Fett</div>;
}

/* ---------- Schnelleintrag ---------- */
function QuickAdd({ day, meal, onClose, onDone }) {
  const [f, setF] = useState({ name: '', kcal: '', p: '', c: '', f: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const n = { kcal: num(f.kcal) || 0, p: num(f.p) || 0, c: num(f.c) || 0, f: num(f.f) || 0 };
    if (!n.kcal && !n.p) return showToast('Kalorien oder Protein eintragen');
    if (!n.kcal) n.kcal = Math.round(n.p * 4 + n.c * 4 + n.f * 9);
    await saveMeal({ id: uid(), day, t: Date.now(), meal, name: f.name.trim() || 'Schnelleintrag', brand: '', grams: 100, n, code: null, source: 'quick', portion: true });
    showToast('Eingetragen'); onClose(); onDone?.();
  };
  return (
    <Sheet open title={`Schnelleintrag · ${meal}`} onClose={onClose} footer={<button class="btn primary block" onClick={save}>Eintragen</button>}>
      <label class="field"><span>Bezeichnung (optional)</span><input value={f.name} onInput={set('name')} placeholder="z. B. Kantine Mittag" /></label>
      <div class="grid2">
        <label class="field"><span>Kalorien (kcal)</span><input inputmode="decimal" value={f.kcal} onInput={set('kcal')} /></label>
        <label class="field"><span>Protein (g)</span><input inputmode="decimal" value={f.p} onInput={set('p')} /></label>
        <label class="field"><span>Kohlenhydrate (g)</span><input inputmode="decimal" value={f.c} onInput={set('c')} /></label>
        <label class="field"><span>Fett (g)</span><input inputmode="decimal" value={f.f} onInput={set('f')} /></label>
      </div>
      <div class="muted small">Für Mahlzeiten, deren Werte du schon kennst – z. B. von der Verpackung oder Speisekarte.</div>
    </Sheet>
  );
}
