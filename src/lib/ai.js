// KI-Fotoerkennung mit der Claude API. Wird erst bei Bedarf geladen (dynamic import).
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { getAiConfig } from './aiConfig';

const Item = z.object({
  name: z.string().describe('Deutscher Name des Lebensmittels, kurz und konkret'),
  grams: z.number().describe('Geschätzte Menge in Gramm'),
  kcal: z.number().describe('Kalorien für diese Menge'),
  protein: z.number().describe('Protein in g für diese Menge'),
  carbs: z.number().describe('Kohlenhydrate in g für diese Menge'),
  fat: z.number().describe('Fett in g für diese Menge'),
  confidence: z.enum(['hoch', 'mittel', 'niedrig']),
});
const Result = z.object({
  meal_name: z.string().describe('Kurzer Name der Mahlzeit, z. B. „Rührei mit Vollkornbrot“'),
  items: z.array(Item),
  notes: z.string().describe('Ein kurzer Satz zu Unsicherheiten (z. B. verstecktes Öl, Soße) oder leer'),
});

const SYSTEM = `Du analysierst Fotos von Mahlzeiten für eine persönliche Ernährungs-App (Kraftsport, Fokus auf Protein).
Erkenne jede sichtbare Komponente einzeln (z. B. Reis, Hähnchenbrust, Soße, Öl/Butter) und schätze die Portion in Gramm anhand von Tellergröße, Besteck und typischen Portionen.
Nutze übliche Nährwerte (z. B. BLS/USDA) für die zubereitete Form. Kalkuliere Fett aus Zubereitung (Bratöl, Butter, Dressing) mit ein, wenn es plausibel ist.
Wenn ein Hinweis des Nutzers vorliegt, hat er Vorrang vor deiner Bildinterpretation.
Wenn auf dem Bild kein Essen zu sehen ist, gib eine leere items-Liste zurück und erkläre es in notes.
Antworte auf Deutsch.`;

/** Bild verkleinern (max. 1568 px) und als JPEG-Base64 liefern */
export async function prepareImage(file) {
  const bmp = await createImageBitmap(file).catch(async () => {
    const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img;
  });
  const max = 1568, s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL('image/jpeg', 0.85);
  return { dataUrl, base64: dataUrl.split(',')[1] };
}

export async function analyzeMeal({ base64, hint }) {
  const { key, model } = getAiConfig();
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt.');
  // Der Schlüssel gehört dem Nutzer selbst und bleibt auf seinem Gerät – deshalb direkter Browser-Zugriff.
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 120_000 });
  const content = [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
    { type: 'text', text: hint?.trim() ? `Hinweis von mir: ${hint.trim()}\n\nAnalysiere die Mahlzeit.` : 'Analysiere die Mahlzeit.' },
  ];
  const params = {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: betaZodOutputFormat(Result) },
    messages: [{ role: 'user', content }],
  };
  // Server-seitiger Fallback bei Ablehnung (nicht verfügbar für Haiku)
  if (!model.startsWith('claude-haiku')) Object.assign(params, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });

  let res;
  try {
    res = await client.beta.messages.parse(params);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('API-Schlüssel ungültig. Bitte in „Mehr → KI-Fotoerkennung“ prüfen.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Kein Zugriff mit diesem API-Schlüssel (Berechtigung oder Guthaben prüfen).');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Zu viele Anfragen – bitte kurz warten.');
    if (e instanceof Anthropic.BadRequestError) throw new Error(`Anfrage abgelehnt: ${e.message}`);
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Keine Verbindung zur Claude API.');
    if (e instanceof Anthropic.APIError) throw new Error(`Claude API Fehler ${e.status ?? ''}: ${e.message}`);
    throw e;
  }
  if (res.stop_reason === 'refusal') throw new Error('Die KI hat die Analyse abgelehnt. Versuche ein anderes Foto.');
  if (res.stop_reason === 'max_tokens') throw new Error('Antwort unvollständig – bitte erneut versuchen.');
  const out = res.parsed_output;
  if (!out) throw new Error('Antwort konnte nicht gelesen werden – bitte erneut versuchen.');
  return { ...out, usage: res.usage, model: res.model };
}
