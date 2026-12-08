// Stilisierte Körper-Illustration (Vorder-/Rückseite). Formen für die rechte Bildhälfte,
// die linke Hälfte wird gespiegelt. Koordinaten: viewBox 0 0 200 420, Mitte x = 100.
const FRONT = {
  traps: [[108, 56, 124, 68, 112, 70]],
  front_delts: [[124, 72, 134, 69, 141, 84, 140, 100, 132, 96, 125, 84]],
  side_delts: [[135, 68, 146, 72, 152, 88, 150, 104, 142, 100, 142, 84]],
  chest: [[102, 76, 122, 74, 130, 86, 134, 102, 126, 112, 112, 116, 102, 112]],
  biceps: [[139, 105, 150, 109, 154, 126, 151, 144, 143, 146, 138, 130, 137, 114]],
  forearms: [[144, 151, 154, 148, 161, 164, 166, 188, 161, 198, 153, 194, 147, 174]],
  abs: [[102, 118, 114, 119, 116, 142, 115, 170, 110, 192, 102, 196]],
  obliques: [[117, 119, 127, 115, 132, 130, 130, 158, 122, 182, 117, 178, 118, 148]],
  quads: [[112, 202, 124, 193, 134, 204, 138, 234, 134, 268, 126, 290, 116, 292, 110, 270, 108, 236]],
  adductors: [[101, 206, 109, 204, 107, 236, 105, 252, 101, 236]],
  calves: [[112, 316, 123, 311, 129, 330, 128, 358, 122, 384, 115, 384, 111, 350]],
};
const FRONT_BASE = [
  { e: [100, 30, 17, 21] },
  { p: [93, 50, 107, 50, 108, 62, 92, 62] },
  { e: [165, 210, 6, 10] },
  { e: [120, 302, 9, 8] },
  { e: [119, 398, 9, 6] },
  { p: [102, 196, 110, 194, 118, 186, 128, 190, 110, 204, 101, 204] },
];
const BACK = {
  traps: [[100, 50, 110, 55, 131, 70, 120, 78, 110, 94, 104, 122, 100, 126]],
  rear_delts: [[133, 70, 144, 74, 151, 90, 149, 104, 139, 96, 130, 81]],
  lats: [[111, 97, 122, 81, 135, 88, 138, 108, 132, 136, 120, 156, 107, 150, 105, 128]],
  triceps: [[139, 104, 150, 107, 155, 124, 152, 142, 144, 146, 138, 128]],
  forearms: [[144, 151, 154, 148, 161, 164, 166, 188, 161, 198, 153, 194, 147, 174]],
  lower_back: [[101, 130, 105, 131, 108, 152, 107, 176, 101, 180]],
  obliques: [[121, 160, 132, 142, 131, 166, 124, 180, 111, 180, 110, 168]],
  glutes: [[102, 186, 118, 181, 133, 192, 138, 214, 129, 232, 112, 232, 102, 224]],
  hamstrings: [[107, 238, 126, 236, 136, 244, 136, 276, 128, 300, 116, 300, 108, 276]],
  adductors: [[101, 236, 105, 238, 106, 266, 101, 262]],
  calves: [[110, 316, 124, 310, 134, 326, 132, 352, 124, 370, 114, 368, 108, 340]],
};
const BACK_BASE = [
  { e: [100, 30, 17, 21] },
  { p: [93, 50, 107, 50, 108, 62, 92, 62] },
  { e: [165, 210, 6, 10] },
  { e: [121, 305, 9, 7] },
  { e: [119, 398, 9, 6] },
];

// Silhouette (rechte Hälfte, von Hals oben bis Fuß innen)
const SIL = [106, 50, 108, 60, 128, 66, 145, 70, 153, 84, 156, 104, 158, 126, 163, 146, 168, 168, 171, 194, 172, 214, 166, 222, 158, 214, 155, 198,
  146, 178, 140, 156, 136, 136, 134, 122, 133, 150, 133, 180, 137, 200, 140, 236, 138, 272, 131, 298, 132, 322, 134, 352, 128, 390, 130, 404,
  110, 406, 110, 372, 108, 330, 107, 300, 104, 262, 101, 238, 100, 236];
const silPath = (() => {
  const r = [];
  for (let i = 0; i < SIL.length; i += 2) r.push([SIL[i], SIL[i + 1]]);
  const l = r.slice().reverse().map(([x, y]) => [200 - x, y]);
  return 'M' + [...r, ...l].map((p) => p.join(',')).join('L') + 'Z';
})();

const pts = (a, mirror) => {
  let s = '';
  for (let i = 0; i < a.length; i += 2) s += `${mirror ? 200 - a[i] : a[i]},${a[i + 1]} `;
  return s;
};

function View({ shapes, base, values, label }) {
  return (
    <svg viewBox="0 0 200 420" class="bodymap-svg" role="img" aria-label={label}>
      <path d={silPath} class="bm-base" fill="#1c1c1c" />
      {base.map((b, i) =>
        b.e ? [false, true].filter((m) => !m || b.e[0] !== 100).map((m) =>
          <ellipse key={`${i}${m}`} cx={m ? 200 - b.e[0] : b.e[0]} cy={b.e[1]} rx={b.e[2]} ry={b.e[3]} class="bm-base" fill="#1c1c1c" />)
          : [false, true].map((m) => <polygon key={`${i}${m}`} points={pts(b.p, m)} class="bm-base" fill="#1c1c1c" />))}
      {Object.entries(shapes).map(([id, polys]) => {
        const v = values[id] || 0;
        const style = v > 0 ? { fill: 'var(--accent)', fillOpacity: 0.22 + 0.78 * Math.min(1, v) } : undefined;
        return polys.map((p, i) => [false, true].map((m) =>
          <polygon key={`${id}${i}${m}`} points={pts(p, m)} class="bm-muscle" fill="#2c2c2c" style={style}><title>{id}</title></polygon>));
      })}
    </svg>
  );
}

/** values: { muscleId: 0..1 } */
export function BodyMap({ values = {}, compact }) {
  return (
    <div class={`bodymap ${compact ? 'compact' : ''}`}>
      <div><View shapes={FRONT} base={FRONT_BASE} values={values} label="Vorderseite" /><span>Vorne</span></div>
      <div><View shapes={BACK} base={BACK_BASE} values={values} label="Rückseite" /><span>Hinten</span></div>
    </div>
  );
}

export const exerciseValues = (ex) => {
  const v = {};
  for (const m of ex?.secondary || []) v[m] = 0.35;
  for (const m of ex?.primary || []) v[m] = 1;
  return v;
};
