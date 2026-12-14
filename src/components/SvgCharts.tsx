import React from 'react';
import { kr, rp } from '../lib/accounting';

export interface ChartSeries {
  n: string;
  c: string;
  v: number[];
}

export function GroupedBarChart({
  labels,
  series,
  ariaLabel,
}: {
  labels: string[];
  series: ChartSeries[];
  ariaLabel: string;
}) {
  const W = 560;
  const H = 250;
  const pl = 62;
  const pr = 10;
  const pt = 14;
  const pb = 30;

  const all = [0];
  series.forEach((s) => s.v.forEach((x) => all.push(x)));
  let mx = Math.max(...all);
  const mn = Math.min(...all);
  if (mx === mn) mx = mx === 0 ? 1 : mx;

  const ph = H - pt - pb;
  const Y = (v: number) => pt + ((mx - v) / (mx - mn)) * ph;
  const y0 = Y(0);

  const n = labels.length;
  const gw = (W - pl - pr) / Math.max(1, n);
  const nS = series.length;
  const bw = Math.min(22, (gw * 0.72) / Math.max(1, nS) - 4);
  const gap = 4;

  return (
    <div>
      <svg
        className="w-full h-auto block"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const v = mx - ((mx - mn) * i) / 4;
          const y = Y(v);
          return (
            <g key={i}>
              <line
                x1={pl}
                x2={W - pr}
                y1={y}
                y2={y}
                stroke="var(--line)"
                strokeWidth={1}
              />
              <text
                x={pl - 8}
                y={y + 5}
                textAnchor="end"
                fill="var(--muted)"
                style={{ font: '600 13px var(--f-body)' }}
              >
                {kr(v)}
              </text>
            </g>
          );
        })}

        <line
          x1={pl}
          x2={W - pr}
          y1={y0}
          y2={y0}
          stroke="var(--muted)"
          strokeWidth={1}
        />

        {labels.map((lb, gi) => {
          const gx = pl + gi * gw + gw / 2;
          const total = nS * bw + (nS - 1) * gap;
          return (
            <g key={lb + gi}>
              {series.map((se, j) => {
                const v = se.v[gi] ?? 0;
                const x = gx - total / 2 + j * (bw + gap);
                const top = Math.min(Y(v), y0);
                const h = Math.max(2, Math.abs(Y(v) - y0));
                return (
                  <rect
                    key={se.n}
                    x={Number(x.toFixed(1))}
                    y={Number(top.toFixed(1))}
                    width={Number(bw.toFixed(1))}
                    height={Number(h.toFixed(1))}
                    rx={4}
                    style={{ fill: se.c }}
                  >
                    <title>{`${se.n} ${lb}: ${rp(v)}`}</title>
                  </rect>
                );
              })}
              <text
                x={Number(gx.toFixed(1))}
                y={H - 8}
                textAnchor="middle"
                fill="var(--muted)"
                style={{ font: '600 13px var(--f-body)' }}
              >
                {lb}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex gap-4 flex-wrap text-xs text-[var(--muted)] mt-2">
        {series.map((s) => (
          <span key={s.n} className="inline-flex items-center gap-1.5">
            <i
              className="inline-block w-2.5 h-2.5 rounded-[3px]"
              style={{ backgroundColor: s.c }}
            />
            {s.n}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DonutPart {
  n: string;
  v: number;
  c: string;
}

export function DonutChart({
  parts,
  total,
}: {
  parts: DonutPart[];
  total: number;
}) {
  const r = 72;
  const C = 2 * Math.PI * r;
  let acc = 0;

  return (
    <svg
      className="w-full h-auto block max-w-[200px] mx-auto"
      viewBox="0 0 200 200"
      role="img"
      aria-label="Komposisi aset"
    >
      <circle
        cx={100}
        cy={100}
        r={r}
        fill="none"
        stroke="var(--soft)"
        strokeWidth={26}
      />
      {parts.map((p) => {
        const len = total ? (p.v / total) * C : 0;
        const offset = -acc;
        acc += len;
        return (
          <circle
            key={p.n}
            cx={100}
            cy={100}
            r={r}
            fill="none"
            stroke={p.c}
            strokeWidth={26}
            strokeDasharray={`${len.toFixed(2)} ${(C - len).toFixed(2)}`}
            strokeDashoffset={offset.toFixed(2)}
            transform="rotate(-90 100 100)"
          >
            <title>{`${p.n}: ${rp(p.v)}`}</title>
          </circle>
        );
      })}
      <text
        x={100}
        y={94}
        textAnchor="middle"
        fill="var(--muted)"
        style={{ font: '600 13px var(--f-body)' }}
      >
        Total aset
      </text>
      <text
        x={100}
        y={119}
        textAnchor="middle"
        fill="var(--ink)"
        style={{ font: '800 18px var(--f-head)' }}
      >
        {kr(total)}
      </text>
    </svg>
  );
}
