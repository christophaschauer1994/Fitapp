import { fmt0, fmt1, dateDay } from '../lib/format';

// Liniendiagramm: points = [{t, v}]
export function LineChart({ points, height = 140, unit = '', decimals = 0 }) {
  if (!points.length) return <div class="empty small">Noch keine Daten</div>;
  const W = 320, H = height, pl = 4, pr = 4, pt = 18, pb = 20;
  const vs = points.map((p) => p.v);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15; min -= pad; max += pad;
  const t0 = points[0].t, t1 = points[points.length - 1].t || t0 + 1;
  const x = (t) => points.length === 1 ? W / 2 : pl + ((t - t0) / (t1 - t0 || 1)) * (W - pl - pr);
  const y = (v) => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const area = `${d}L${x(t1).toFixed(1)},${H - pb}L${x(t0).toFixed(1)},${H - pb}Z`;
  const last = points[points.length - 1];
  const f = decimals ? fmt1 : fmt0;
  const maxP = points.reduce((a, b) => (b.v > a.v ? b : a));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="chart" preserveAspectRatio="none">
      <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28" /><stop offset="1" stop-color="var(--accent)" stop-opacity="0" /></linearGradient></defs>
      <path d={area} fill="url(#ga)" />
      <path d={d} fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
      {points.length < 30 && points.map((p) => <circle cx={x(p.t)} cy={y(p.v)} r="2.6" fill="var(--accent)" />)}
      <text x={x(maxP.t)} y={y(maxP.v) - 7} class="chart-lbl" text-anchor={x(maxP.t) > W * 0.8 ? 'end' : x(maxP.t) < W * 0.2 ? 'start' : 'middle'}>{f(maxP.v)}{unit}</text>
      <text x={pl} y={H - 5} class="chart-axis">{dateDay(t0)}</text>
      <text x={W - pr} y={H - 5} class="chart-axis" text-anchor="end">{dateDay(last.t)}</text>
    </svg>
  );
}

// Säulendiagramm: bars = [{label, v, sub}]
export function BarChart({ bars, height = 120, format = fmt0, highlightLast = true }) {
  const W = 320, H = height, pb = 18, pt = 16;
  const max = Math.max(1, ...bars.map((b) => b.v));
  const bw = W / bars.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="chart">
      {bars.map((b, i) => {
        const h = (b.v / max) * (H - pb - pt);
        const on = highlightLast && i === bars.length - 1;
        return (
          <g>
            <rect x={i * bw + bw * 0.18} y={H - pb - h} width={bw * 0.64} height={Math.max(h, b.v ? 2 : 0)} rx="3"
              fill={on ? 'var(--accent)' : '#3a3a3a'} />
            {b.v > 0 && <text x={i * bw + bw / 2} y={H - pb - h - 4} class="chart-lbl sm" text-anchor="middle">{format(b.v)}</text>}
            <text x={i * bw + bw / 2} y={H - 4} class="chart-axis" text-anchor="middle">{b.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Horizontale Balken mit Zielmarke
export function TargetBars({ rows }) {
  return (
    <div class="tbars">
      {rows.map((r) => {
        const max = Math.max(r.target * 1.5, r.v);
        return (
          <div class="tbar">
            <div class="tbar-l">{r.label}</div>
            <div class="tbar-track">
              <div class="tbar-fill" style={{ width: `${(r.v / max) * 100}%`, opacity: r.v >= r.target ? 1 : 0.55 }} />
              <div class="tbar-target" style={{ left: `${(r.target / max) * 100}%` }} />
            </div>
            <div class="tbar-v">{fmt1(r.v)}<small>/{r.target}</small></div>
            <div class="tbar-f">{r.freq ? `${r.freq}×` : '–'}</div>
          </div>
        );
      })}
    </div>
  );
}
