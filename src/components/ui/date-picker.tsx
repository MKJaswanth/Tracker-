"use client";

import * as React from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { toDateInputValue } from "@/lib/format";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDisplayDate(dateStr: string): string {
  const todayStr = toDateInputValue();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterdayStr = toDateInputValue(yest);

  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const short = utc.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  if (dateStr === todayStr) return `Today, ${short}`;
  if (dateStr === yesterdayStr) return `Yesterday, ${short}`;

  const weekday = utc.toLocaleDateString("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${weekday}, ${short}`;
}

export function DatePicker({
  value,
  onChange,
}: {
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
}) {
  const [open, setOpen] = React.useState(false);

  const [selY, selM] = value.split("-").map(Number);
  const [viewYear, setViewYear] = React.useState(selY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = React.useState(
    (selM || new Date().getMonth() + 1) - 1
  ); // 0-11

  const todayStr = toDateInputValue();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterdayStr = toDateInputValue(yest);

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();

  const monthHeading = new Date(
    Date.UTC(viewYear, viewMonth, 1)
  ).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  function selectDay(day: number) {
    const formatted = `${viewYear}-${String(viewMonth + 1).padStart(
      2,
      "0"
    )}-${String(day).padStart(2, "0")}`;
    onChange(formatted);
    setOpen(false);
  }

  function quickSelect(target: string) {
    onChange(target);
    const [y, m] = target.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setOpen(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">Date</label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => quickSelect(todayStr)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              value === todayStr
                ? "bg-teal-50 text-teal-800 border border-teal-200"
                : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => quickSelect(yesterdayStr)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              value === yesterdayStr
                ? "bg-teal-50 text-teal-800 border border-teal-200"
                : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            Yesterday
          </button>
        </div>
      </div>

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          if (!open) {
            const [y, m] = value.split("-").map(Number);
            setViewYear(y);
            setViewMonth(m - 1);
          }
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 hover:bg-slate-50 focus:border-teal-600 focus:outline-none focus:ring-3 focus:ring-teal-600/12 cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          <Calendar className="h-4 w-4 text-teal-700" />
          <span>{formatDisplayDate(value)}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Inline Expandable Calendar Grid */}
      {open && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-slate-900">
              {monthHeading}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((w) => (
              <span
                key={w}
                className="text-[10px] font-semibold uppercase text-slate-400 py-1"
              >
                {w}
              </span>
            ))}

            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`empty-${i}`} />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(
                2,
                "0"
              )}-${String(day).padStart(2, "0")}`;
              const isSelected = iso === value;
              const isToday = iso === todayStr;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`h-9 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-teal-700 text-white shadow-2xs"
                      : isToday
                        ? "border border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100"
                        : "text-slate-700 hover:bg-white"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
