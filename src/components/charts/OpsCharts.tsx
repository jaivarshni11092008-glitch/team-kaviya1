import React, { useMemo, useState } from 'react';
import type { DailyTrendPoint } from '../../types/nexora.ts';

export type TrendMetricKey =
  | 'inventory'
  | 'workforce'
  | 'orders'
  | 'pipeline'
  | 'suppliers'
  | 'alerts';

interface OpsTrendChartProps {
  series: DailyTrendPoint[];
  rangeDays: 7 | 14 | 30;
  metric: TrendMetricKey;
}

export const OpsTrendChart: React.FC<OpsTrendChartProps> = ({
  series,
  rangeDays,
  metric,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const sliced = useMemo(() => series.slice(-rangeDays), [series, rangeDays]);

  const width = 720;
  const height = 220;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { primaryValues, secondaryValues, maxVal, unitLabel, primaryLabel, secondaryLabel } =
    useMemo(() => {
      let pVals: number[] = [];
      let sVals: number[] = [];
      let unit = '';
      let pLabel = '';
      let sLabel = '';

      switch (metric) {
        case 'inventory':
          pVals = sliced.map((d) => d.stockOutUnits);
          sVals = sliced.map((d) => d.stockInUnits);
          unit = ' units';
          pLabel = 'Stock Out';
          sLabel = 'Stock In';
          break;
        case 'workforce':
          pVals = sliced.map((d) => d.attendancePct);
          unit = '%';
          pLabel = 'Attendance %';
          break;
        case 'orders':
          pVals = sliced.map((d) => d.ordersFulfilled);
          sVals = sliced.map((d) => d.ordersPending);
          unit = ' orders';
          pLabel = 'Fulfilled';
          sLabel = 'Pending';
          break;
        case 'pipeline':
          pVals = sliced.map((d) => Math.round(d.pipelineValue / 1000));
          unit = 'k USD';
          pLabel = 'Active Pipeline ($k)';
          break;
        case 'suppliers':
          pVals = sliced.map((d) => d.supplierOnTimePct);
          unit = '%';
          pLabel = 'On-Time Delivery %';
          break;
        case 'alerts':
          pVals = sliced.map((d) => d.alertsOpened);
          unit = ' alerts';
          pLabel = 'Alerts Opened';
          break;
      }

      const rawMax = Math.max(10, ...pVals, ...(sVals.length ? sVals : [0]));
      const ceilMax = metric === 'workforce' || metric === 'suppliers' ? 100 : Math.ceil(rawMax * 1.15);
      return {
        primaryValues: pVals,
        secondaryValues: sVals,
        maxVal: ceilMax,
        unitLabel: unit,
        primaryLabel: pLabel,
        secondaryLabel: sLabel,
      };
    }, [sliced, metric]);

  if (sliced.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
        No trend data in selected window.
      </div>
    );
  }

  const xAt = (i: number) =>
    sliced.length === 1
      ? padLeft + plotW / 2
      : padLeft + (i / (sliced.length - 1)) * plotW;

  const yAt = (v: number) => padTop + plotH - (v / maxVal) * plotH;

  const primaryPath = primaryValues
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
    .join(' ');

  const areaPath = `${primaryPath} L ${xAt(sliced.length - 1).toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${xAt(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const secondaryPath =
    secondaryValues.length > 0
      ? secondaryValues
          .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
          .join(' ')
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxVal * r));
  const stepLabel = Math.max(1, Math.floor(sliced.length / 6));

  const activePoint = hoverIdx !== null ? sliced[hoverIdx] : null;

  return (
    <div className="relative">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#14233B] dark:text-slate-200 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#3478F6]" />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5 text-[#14233B]/75 dark:text-slate-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#18B6C9]" />
              {secondaryLabel}
            </span>
          )}
        </div>
        {activePoint && hoverIdx !== null && (
          <div className="font-mono tabular-nums text-[11px] text-[#14233B] dark:text-slate-200 bg-[#F4F7FB] dark:bg-[#182842] px-2.5 py-1 rounded border border-[#14233B]/10 dark:border-white/10">
            {activePoint.label}: {primaryValues[hoverIdx]}
            {unitLabel}
            {secondaryValues.length > 0 && ` · ${secondaryLabel}: ${secondaryValues[hoverIdx]}${unitLabel}`}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="nexoraChartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3478F6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#3478F6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-[#14233B]/10 dark:text-white/10"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#14233B]/55 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Primary area + stroke */}
        <path d={areaPath} fill="url(#nexoraChartFill)" />
        <path
          d={primaryPath}
          fill="none"
          stroke="#3478F6"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Secondary stroke */}
        {secondaryPath && (
          <path
            d={secondaryPath}
            fill="none"
            stroke="#18B6C9"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* X-axis ticks */}
        {sliced.map((d, i) => {
          if (i % stepLabel !== 0 && i !== sliced.length - 1) return null;
          return (
            <text
              key={d.date}
              x={xAt(i)}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#14233B]/55 dark:fill-slate-400 text-[10px] font-mono"
            >
              {d.label}
            </text>
          );
        })}

        {/* Hover vertical indicator & interactive hit zones */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={xAt(hoverIdx)}
              x2={xAt(hoverIdx)}
              y1={padTop}
              y2={padTop + plotH}
              stroke="#3478F6"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <circle
              cx={xAt(hoverIdx)}
              cy={yAt(primaryValues[hoverIdx])}
              r="4"
              fill="#3478F6"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            {secondaryValues.length > 0 && (
              <circle
                cx={xAt(hoverIdx)}
                cy={yAt(secondaryValues[hoverIdx])}
                r="4"
                fill="#18B6C9"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            )}
          </g>
        )}

        {sliced.map((d, i) => {
          const sliceW = plotW / sliced.length;
          return (
            <rect
              key={d.date}
              x={xAt(i) - sliceW / 2}
              y={padTop}
              width={sliceW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
};
