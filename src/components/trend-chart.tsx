"use client";

import * as React from "react";
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "./ui/primitives";
import { formatINR } from "@/lib/format";
import type { TrendPoint } from "@/lib/trends";

export function TrendChart({
  trends,
  expenseDeltaPct,
  title = "6-month cashflow",
}: {
  trends: TrendPoint[];
  expenseDeltaPct?: number | null;
  title?: string;
}) {
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);

  if (!trends || trends.length === 0) return null;

  const hasAnyData = trends.some(
    (t) => t.incomePaise > 0 || t.expensePaise > 0
  );
  if (!hasAnyData) return null;

  const maxPaise = Math.max(
    ...trends.flatMap((t) => [t.incomePaise, t.expensePaise]),
    100
  );

  const activePoint =
    trends.find((t) => t.key === selectedKey) ?? trends[trends.length - 1];
  const prevMonthLabel =
    trends.length >= 2 ? trends[trends.length - 2].label : "last month";

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        </div>

        {expenseDeltaPct !== null && expenseDeltaPct !== undefined ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
              expenseDeltaPct <= 0
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                : "bg-amber-50 text-amber-800 border border-amber-200/80"
            }`}
          >
            {expenseDeltaPct <= 0 ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <TrendingUp className="h-3 w-3" />
            )}
            {Math.abs(expenseDeltaPct)}%{" "}
            {expenseDeltaPct <= 0 ? "lower" : "higher"} than {prevMonthLabel}
          </span>
        ) : (
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-emerald-500" />
              In
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-slate-800" />
              Out
            </span>
          </div>
        )}
      </div>

      {/* 6-Month Bar Columns */}
      <div className="grid grid-cols-6 gap-2 items-end h-32 pt-2">
        {trends.map((point) => {
          const isSelected = activePoint.key === point.key;
          const incPct =
            point.incomePaise > 0
              ? Math.max(8, Math.round((point.incomePaise / maxPaise) * 100))
              : 0;
          const expPct =
            point.expensePaise > 0
              ? Math.max(8, Math.round((point.expensePaise / maxPaise) * 100))
              : 0;

          return (
            <button
              key={point.key}
              type="button"
              onClick={() => setSelectedKey(point.key)}
              className={`group flex flex-col items-center gap-1.5 h-full justify-end rounded-xl p-1.5 transition-colors cursor-pointer ${
                isSelected ? "bg-slate-100/90" : "hover:bg-slate-50"
              }`}
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1">
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-emerald-500 transition-all duration-300"
                  style={{ height: `${incPct}%` }}
                  title={`Income: ${formatINR(point.incomePaise)}`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-sm bg-slate-800 transition-all duration-300"
                  style={{ height: `${expPct}%` }}
                  title={`Expense: ${formatINR(point.expensePaise)}`}
                />
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  isSelected ? "text-teal-700" : "text-slate-500"
                }`}
              >
                {point.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Month Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs tabular-nums">
        <span className="font-semibold text-slate-700">
          {activePoint.label} summary
        </span>
        <div className="flex items-center gap-3">
          <span className="text-emerald-600 font-semibold">
            In {formatINR(activePoint.incomePaise, { compact: true })}
          </span>
          <span className="text-slate-900 font-semibold">
            Out {formatINR(activePoint.expensePaise, { compact: true })}
          </span>
          <span
            className={`font-bold ${
              activePoint.netPaise >= 0 ? "text-teal-700" : "text-rose-600"
            }`}
          >
            {activePoint.netPaise >= 0 ? "+" : ""}
            {formatINR(activePoint.netPaise, { compact: true })}
          </span>
        </div>
      </div>
    </Card>
  );
}
