// Muskeln mit Gruppe, Wochenziel (Sätze) und Erholungszeit (Stunden)
export const MUSCLES = {
  chest:      { name: 'Brust',              short: 'Brust',      group: 'Brust',     target: 10, recovery: 72 },
  front_delts:{ name: 'Vordere Schulter',   short: 'Vord. Schulter', group: 'Schultern', target: 6,  recovery: 48 },
  side_delts: { name: 'Seitliche Schulter', short: 'Seitl. Schulter', group: 'Schultern', target: 8,  recovery: 48 },
  rear_delts: { name: 'Hintere Schulter',   short: 'Hint. Schulter', group: 'Schultern', target: 6,  recovery: 48 },
  lats:       { name: 'Latissimus',         short: 'Lat',        group: 'Rücken',    target: 10, recovery: 72 },
  traps:      { name: 'Trapez / oberer Rücken', short: 'Trapez', group: 'Rücken',    target: 6,  recovery: 48 },
  lower_back: { name: 'Unterer Rücken',     short: 'Unt. Rücken', group: 'Rücken',   target: 4,  recovery: 72 },
  biceps:     { name: 'Bizeps',             short: 'Bizeps',     group: 'Arme',      target: 8,  recovery: 48 },
  triceps:    { name: 'Trizeps',            short: 'Trizeps',    group: 'Arme',      target: 8,  recovery: 48 },
  forearms:   { name: 'Unterarme',          short: 'Unterarme',  group: 'Arme',      target: 4,  recovery: 48 },
  abs:        { name: 'Bauch',              short: 'Bauch',      group: 'Core',      target: 6,  recovery: 48 },
  obliques:   { name: 'Seitliche Bauchmuskeln', short: 'Seitl. Bauch', group: 'Core', target: 4, recovery: 48 },
  glutes:     { name: 'Gesäß',              short: 'Gesäß',      group: 'Beine',     target: 8,  recovery: 72 },
  quads:      { name: 'Quadrizeps',         short: 'Quadrizeps', group: 'Beine',     target: 10, recovery: 72 },
  hamstrings: { name: 'Beinbeuger',         short: 'Beinbeuger', group: 'Beine',     target: 8,  recovery: 72 },
  adductors:  { name: 'Adduktoren',         short: 'Adduktoren', group: 'Beine',     target: 4,  recovery: 48 },
  calves:     { name: 'Waden',              short: 'Waden',      group: 'Beine',     target: 6,  recovery: 48 },
};
export const MUSCLE_IDS = Object.keys(MUSCLES);
export const GROUPS = ['Brust', 'Rücken', 'Schultern', 'Arme', 'Core', 'Beine'];
export const LEG_MUSCLES = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'];

// Trainingstypen für Empfehlungen
export const SPLITS = {
  push: { name: 'Push', muscles: ['chest', 'front_delts', 'side_delts', 'triceps'] },
  pull: { name: 'Pull', muscles: ['lats', 'traps', 'rear_delts', 'biceps', 'forearms'] },
  legs: { name: 'Beine', muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'lower_back'] },
  upper: { name: 'Oberkörper', muscles: ['chest', 'lats', 'traps', 'side_delts', 'rear_delts', 'biceps', 'triceps'] },
};
