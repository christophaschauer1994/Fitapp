const T = (id, name, items) => ({ id, name, items: items.map(([exerciseId, sets]) => ({ exerciseId, sets })) });

export const DEFAULT_TEMPLATES = [
  T('tpl_push', 'Push', [['bench_press', 4], ['incline_db_press', 3], ['ohp', 3], ['lateral_raise', 3], ['triceps_pushdown', 3], ['overhead_triceps', 2]]),
  T('tpl_pull', 'Pull', [['pull_up', 3], ['barbell_row', 3], ['lat_pulldown', 3], ['face_pull', 3], ['db_curl', 3], ['hammer_curl', 2]]),
  T('tpl_legs', 'Beine', [['squat', 4], ['rdl', 3], ['leg_press', 3], ['leg_curl_seated', 3], ['standing_calf_raise', 3], ['hanging_leg_raise', 3]]),
  T('tpl_upper', 'Oberkörper', [['bench_press', 3], ['barbell_row', 3], ['db_shoulder_press', 3], ['lat_pulldown', 3], ['lateral_raise', 3], ['db_curl', 2], ['triceps_pushdown', 2]]),
  T('tpl_lower', 'Unterkörper (läuferfreundlich)', [['bulgarian_split_squat', 3], ['rdl', 3], ['hip_thrust', 3], ['leg_curl_seated', 2], ['seated_calf_raise', 3], ['pallof_press', 3]]),
];

export const DEFAULT_QUOTES = [
  'Disziplin schlägt Motivation.',
  'Jeder Satz zählt.',
  'Stärker als gestern.',
  'Kein Shortcut. Nur Arbeit.',
  'Der Körper erreicht, was der Kopf glaubt.',
  'Schwer ist relativ. Weitermachen nicht.',
  'Klein anfangen. Nie aufhören.',
  'Heute investiert. Morgen geerntet.',
  'Ausreden verbrennen keine Kalorien.',
  'Konstanz ist der eigentliche Rekord.',
];

export const ACCENTS = ['#C6FF3D', '#3DFFB5', '#3DD5FF', '#FF5A3D', '#FFB13D', '#B57BFF'];

export const DEFAULT_SETTINGS = {
  id: 'settings',
  bodyweight: 75,
  restSec: 90,
  accent: '#C6FF3D',
  quotes: DEFAULT_QUOTES,
  barKg: 20,
  goals: { kcal: 2500, p: 150, c: 300, f: 75, water: 2500 },
};
