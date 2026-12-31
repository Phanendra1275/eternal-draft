"use client";

import React, { useState } from "react";

export interface ChartDatum {
  label: string;
  sublabel?: string;
  a: number;
  b: number;
  extra?: string;
}

interface AdminBarChartProps {
  data: ChartDatum[];
  mode: "grouped" | "stacked";
  labelA: string;
  labelB: string;
  colorAClass?: string;
  colorBClass?: string;
  formatValue?: (val: number) => string;
  height?: number;
  emptyText?: string;
}

export const AdminBarChart: React.FC<AdminBarChartProps> = ({
  data,
  mode,
  labelA,
  labelB,
  colorAClass = "bg-slate-400 dark:bg-zinc-500",
  colorBClass = "bg-[#0369A1] dark:bg-[#49B0EA]",
  formatValue = (v) => String(Math.round(v * 10) / 10),
  height = 200,
  emptyText = "No data yet in this period",
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = data.reduce((acc, d) => {
    const v = mode === "stacked" ? d.a + d.b : Math.max(d.a, d.b);
    return v > acc ? v : acc;
  }, 0);
  const safeMax = maxVal > 0 ? maxVal : 1;
  const allZero = maxVal === 0;
  const labelStep = data.length > 18 ? 4 : data.length > 12 ? 2 : 1;

  return (
    <div className="space-y-3">
      {/* Legend + Active Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
            <span className={`w-2.5 h-2.5 rounded-[3px] ${colorAClass}`} />
            {labelA}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
            <span className={`w-2.5 h-2.5 rounded-[3px] ${colorBClass}`} />
            {labelB}
          </span>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] ? (
          <div className="font-mono text-[10px] text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 rounded-full px-2.5 py-0.5 tabular-nums">
            {data[hoveredIdx].sublabel || data[hoveredIdx].label} · {labelA}:{" "}
            <span className="font-bold">{formatValue(data[hoveredIdx].a)}</span> · {labelB}:{" "}
            <span className="font-bold">{formatValue(data[hoveredIdx].b)}</span>
            {data[hoveredIdx].extra ? ` · ${data[hoveredIdx].extra}` : ""}
          </div>
        ) : (
          <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
            Hover bars for exact breakdown
          </span>
        )}
      </div>

      {/* Chart Area */}
      <div className="relative" style={{ height }}>
        {/* Horizontal Gridlines */}
        {[1, 0.75, 0.5, 0.25, 0].map((frac) => (
          <div
            key={frac}
            className="absolute inset-x-0 border-t border-slate-200/75 dark:border-white/[0.06] flex items-center pointer-events-none"
            style={{ top: `${(1 - frac) * 100}%` }}
          >
            <span className="text-[9px] font-mono tabular-nums text-slate-400 dark:text-zinc-600 -translate-y-1/2 pr-2 bg-white dark:bg-[#111315]">
              {allZero ? (frac === 0 ? "0" : "") : formatValue(safeMax * frac)}
            </span>
          </div>
        ))}

        {/* Bars */}
        <div className="absolute inset-y-0 left-9 right-0 flex items-end gap-1 sm:gap-1.5 pt-1">
          {data.map((item, idx) => {
            const isHover = hoveredIdx === idx;
            const totalPct = ((item.a + item.b) / safeMax) * 100;
            const aPct = mode === "stacked" ? (item.a / safeMax) * 100 : (item.a / safeMax) * 100;
            const bPct = mode === "stacked" ? (item.b / safeMax) * 100 : (item.b / safeMax) * 100;

            return (
              <div
                key={`${item.label}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                tabIndex={0}
                className={`relative flex-1 h-full flex items-end justify-center cursor-pointer rounded-t-md outline-none transition-colors ${
                  isHover ? "bg-slate-200/50 dark:bg-white/[0.04]" : ""
                }`}
                aria-label={`${item.label}: ${labelA} ${formatValue(item.a)}, ${labelB} ${formatValue(item.b)}`}
              >
                {mode === "stacked" ? (
                  <div
                    className="w-full max-w-[26px] flex flex-col justify-end rounded-t-[4px] overflow-hidden transition-all duration-300"
                    style={{ height: `${item.a + item.b > 0 ? Math.max(3, totalPct) : 0}%` }}
                  >
                    {item.b > 0 && (
                      <div
                        className={`${colorBClass} w-full`}
                        style={{
                          height: `${(bPct / Math.max(0.001, aPct + bPct)) * 100}%`,
                        }}
                      />
                    )}
                    {item.a > 0 && (
                      <div
                        className={`${colorAClass} w-full`}
                        style={{
                          height: `${(aPct / Math.max(0.001, aPct + bPct)) * 100}%`,
                        }}
                      />
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex items-end justify-center gap-[2px] px-[1px]">
                    <div
                      className={`${colorAClass} flex-1 max-w-[12px] rounded-t-[3px] transition-all duration-300`}
                      style={{ height: `${item.a > 0 ? Math.max(3, aPct) : 0}%` }}
                    />
                    <div
                      className={`${colorBClass} flex-1 max-w-[12px] rounded-t-[3px] transition-all duration-300`}
                      style={{ height: `${item.b > 0 ? Math.max(3, bPct) : 0}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {allZero && (
          <div className="absolute inset-0 left-9 flex items-center justify-center pointer-events-none">
            <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 bg-white/85 dark:bg-[#111315]/85 px-3 py-1 rounded-full border border-slate-200 dark:border-white/10">
              {emptyText}
            </span>
          </div>
        )}
      </div>

      {/* X-Axis Labels */}
      <div className="flex items-center pl-9 gap-1 sm:gap-1.5">
        {data.map((item, idx) => (
          <div
            key={`lbl-${item.label}-${idx}`}
            className="flex-1 text-center text-[9px] font-mono text-slate-400 dark:text-zinc-500 truncate"
          >
            {idx % labelStep === 0 || idx === data.length - 1 ? item.label : ""}
          </div>
        ))}
      </div>
    </div>
  );
};
