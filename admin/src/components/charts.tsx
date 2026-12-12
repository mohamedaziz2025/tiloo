import { useEffect, useRef, useState } from 'react';

// Colonnes (une seule série) : grille discrète, extrémités arrondies, info-bulle au survol.
export function ColumnChart({ data, label, height = 180, format = (n: number) => String(n) }: { data: { key: string; label: string; value: number }[]; label: string; height?: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const padL = 28;
  const padB = 22;
  const padT = 8;
  const plotW = width - padL;
  const plotH = height - padB - padT;
  const max = Math.max(1, ...data.map((d) => d.value));
  // Graduations entières lisibles (0, pas, 2 × pas…).
  const step = Math.max(1, Math.ceil(max / 3));
  const top = step * Math.ceil(max / step);
  const ticks = [...Array(Math.floor(top / step) + 1)].map((_, i) => i * step);
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(28, slot - 2));
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(plotW / 70)));
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="chart" ref={ref}>
      <svg height={height} role="img" aria-label={`${label} : ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={padL - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * slot + (slot - barW) / 2;
          const yy = y(d.value);
          const hgt = padT + plotH - yy;
          const r = Math.min(4, barW / 2, hgt);
          return (
            <g key={d.key}>
              {d.value > 0 ? (
                <path
                  d={`M${x},${padT + plotH} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + barW - r} Q${x + barW},${yy} ${x + barW},${yy + r} V${padT + plotH} Z`}
                  fill="var(--series-1)"
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              ) : null}
              {i % labelEvery === 0 ? (
                <text x={padL + i * slot + slot / 2} y={height - 6} textAnchor="middle" fontSize={11} fill="var(--muted)">
                  {d.label}
                </text>
              ) : null}
              {/* Zone de survol plus large que la barre. */}
              <rect x={padL + i * slot} y={padT} width={slot} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          );
        })}
        <line x1={padL} x2={width} y1={padT + plotH} y2={padT + plotH} stroke="var(--line-strong)" strokeWidth={1} />
      </svg>
      {h ? (
        <div className="tip" style={{ left: padL + (hover as number) * slot + slot / 2, top: y(h.value) }}>
          <div className="muted">{h.label}</div>
          <strong>{format(h.value)}</strong> {label.toLowerCase()}
        </div>
      ) : null}
    </div>
  );
}

// Barres horizontales étiquetées (une seule mesure par ligne).
export function HBars({ rows, format = (n: number) => String(n) }: { rows: { key: string; label: string; value: number; hint?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar" key={r.key}>
          <div style={{ minWidth: 0 }}>
            <div className="cell-main" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</div>
            {r.hint ? <div className="cell-sub">{r.hint}</div> : null}
          </div>
          <div className="track" title={`${r.label} : ${format(r.value)}`}>
            <div className="fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          <strong className="num">{format(r.value)}</strong>
        </div>
      ))}
    </div>
  );
}
