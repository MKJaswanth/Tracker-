"use client";

import * as React from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { getMonthInfo } from "@/lib/format";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function MonthSwitcher({
  label,
  monthKey,
  onPrev,
  onNext,
  onSelectMonth,
}: {
  label: string;
  monthKey?: string;
  onPrev: () => void;
  onNext: () => void;
  onSelectMonth?: (nextKey: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const currentInfo = getMonthInfo();
  const activeKey = monthKey || currentInfo.key;
  const activeYear = Number(activeKey.slice(0, 4)) || new Date().getFullYear();
  const [viewYear, setViewYear] = React.useState(activeYear);

  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function pickMonth(monthIdx: number) {
    const next = `${viewYear}-${String(monthIdx + 1).padStart(2, "0")}`;
    onSelectMonth?.(next);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous month"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {onSelectMonth ? (
          <button
            type="button"
            onClick={() => {
              setViewYear(activeYear);
              setOpen((o) => !o);
            }}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-teal-700" />
            <span>{label}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <span className="min-w-[84px] text-center text-sm font-semibold text-slate-800 px-1.5">
            {label}
          </span>
        )}

        <button
          type="button"
          onClick={onNext}
          aria-label="Next month"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 12-Month Picker Popover */}
      {open && onSelectMonth && (
        <div className="absolute right-0 mt-2 z-40 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="flex items-center justify-between mb-2.5">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Previous year"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold tabular-nums text-slate-900">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Next year"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHORT_MONTHS.map((mName, idx) => {
              const key = `${viewYear}-${String(idx + 1).padStart(2, "0")}`;
              const isSelected = key === activeKey;
              const isCurrent = key === currentInfo.key;

              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => pickMonth(idx)}
                  className={`h-9 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-teal-700 text-white shadow-2xs"
                      : isCurrent
                        ? "border border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100"
                        : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>

          {activeKey !== currentInfo.key && (
            <button
              type="button"
              onClick={() => {
                onSelectMonth(currentInfo.key);
                setOpen(false);
              }}
              className="mt-2.5 w-full h-8 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
            >
              Jump to {currentInfo.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
