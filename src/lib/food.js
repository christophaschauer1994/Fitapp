// Open Food Facts + Nährwert-Helfer. Nährwerte werden immer pro 100 g gespeichert: n = {kcal, p, c, f}
const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_de,generic_name_de,brands,nutriments,serving_quantity,serving_size,image_small_url,quantity';

export const MEALS = ['Frühstück', 'Mittagessen', 'Abendessen', 'Snacks'];
export const defaultMeal = (h = new Date().getHours()) => (h < 10 ? 'Frühstück' : h < 15 ? 'Mittagessen' : h < 18 ? 'Snacks' : 'Abendessen');

const r1 = (x) => Math.round((x || 0) * 10) / 10;

export function normalizeOff(p) {
  const n = p?.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  if (kcal == null) return null;
  const name = (p.product_name_de || p.product_name || p.generic_name_de || '').trim();
  if (!name) return null;
  const sq = parseFloat(p.serving_quantity);
  return {
    code: p.code, name, brand: (p.brands || '').split(',')[0].trim(),
    n: { kcal: Math.round(kcal), p: r1(n.proteins_100g), c: r1(n.carbohydrates_100g), f: r1(n.fat_100g) },
    serving: sq > 0 && sq < 2000 ? Math.round(sq) : null,
    servingLabel: p.serving_size || null,
    image: p.image_small_url || null,
    source: 'off',
  };
}

export async function searchFoods(q, signal) {
  const url = `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&sort_by=unique_scans_n&lc=de&cc=de&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(res.status === 429 || res.status === 503 ? 'Open Food Facts ist gerade überlastet – kurz warten.' : `Fehler ${res.status}`);
  const j = await res.json();
  return (j.products || []).map(normalizeOff).filter(Boolean);
}

export async function lookupBarcode(code) {
  const res = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Fehler ${res.status}`);
  const j = await res.json();
  if (j.status !== 1 && j.status !== 'success') return null;
  return normalizeOff({ ...j.product, code: j.product?.code || code });
}

export const macros = (n, grams) => {
  const k = (grams || 0) / 100;
  return { kcal: (n.kcal || 0) * k, p: (n.p || 0) * k, c: (n.c || 0) * k, f: (n.f || 0) * k };
};
export const sumMacros = (entries) => entries.reduce((s, e) => {
  const m = macros(e.n, e.grams);
  s.kcal += m.kcal; s.p += m.p; s.c += m.c; s.f += m.f; return s;
}, { kcal: 0, p: 0, c: 0, f: 0 });

export const foodKey = (f) => f.code || `${f.name}|${f.brand || ''}`.toLowerCase();
