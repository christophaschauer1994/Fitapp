// API-Schlüssel bewusst NICHT in IndexedDB → landet nie im Backup-Export.
const K = 'fit_ai_key', M = 'fit_ai_model';
export const AI_MODELS = [
  ['claude-opus-5-5', 'Claude Opus 5.5 – beste Schätzung (~3–5 ct/Foto)'],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5 – günstiger (~2 ct/Foto)'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5 – sehr günstig, ungenauer'],
];
export const getAiConfig = () => ({ key: localStorage.getItem(K) || '', model: localStorage.getItem(M) || AI_MODELS[0][0] });
export const setAiKey = (v) => (v ? localStorage.setItem(K, v.trim()) : localStorage.removeItem(K));
export const setAiModel = (v) => localStorage.setItem(M, v);
