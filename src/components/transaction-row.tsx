"use client";

import * as React from "react";
import { ChevronDown, Copy, Pencil, Trash2 } from "lucide-react";
import { CategoryIcon } from "./category-icon";
import { formatDateShort, formatINR } from "@/lib/format";
import { PAYMENT_MODES } from "@/lib/validation";

export interface TransactionItem {
  id: string;
  type: "INCOME" | "EXPENSE";
  amountPaise: number;
  categoryId: string;
  paymentMode: string;
  note: string | null;
  date: string;
  pendingSync?: boolean;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    type: string;
  };
  user?: {
    id: string;
    name: string;
    username: string;
    avatarColor: string;
  };
}

export function TransactionRow({
  tx,
  showMember = false,
  onEdit,
  onRepeat,
  onDelete,
}: {
  tx: TransactionItem;
  showMember?: boolean;
  onEdit?: (tx: TransactionItem) => void;
  onRepeat?: (tx: TransactionItem) => void;
  onDelete?: (tx: TransactionItem) => void;
}) {
  const [expanded, setExpanded] = React.useState(false);

  const modeLabel =
    PAYMENT_MODES.find((m) => m.value === tx.paymentMode)?.label ||
    tx.paymentMode;
  const isIncome = tx.type === "INCOME";
  const hasActions = Boolean(onRepeat || onEdit || onDelete);
  const accentColor = tx.category.color || "#0f766e";

  const primaryTitle = tx.note?.trim() ? tx.note.trim() : tx.category.name;
  const secondaryMeta = tx.note?.trim()
    ? `${tx.category.name} • ${formatDateShort(tx.date)}`
    : formatDateShort(tx.date);

  return (
    <div
      className={`transition-colors ${
        expanded ? "bg-slate-50/90" : "hover:bg-slate-50/70"
      }`}
    >
      <div
        role={hasActions ? "button" : undefined}
        tabIndex={hasActions ? 0 : undefined}
        aria-expanded={hasActions ? expanded : undefined}
        onClick={() => {
          if (hasActions) setExpanded((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (hasActions && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setExpanded((prev) => !prev);
          }
        }}
        className={`flex items-center justify-between gap-3 py-3.5 px-4 ${
          hasActions ? "cursor-pointer select-none" : ""
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* Soft-tinted Category Badge */}
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: `${accentColor}14`,
              borderColor: `${accentColor}30`,
              color: accentColor,
            }}
          >
            <CategoryIcon icon={tx.category.icon} className="h-[18px] w-[18px]" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-slate-900 leading-snug">
                {primaryTitle}
              </p>
              {tx.pendingSync && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700 shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Pending sync
                </span>
              )}
              {showMember && tx.user && (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shrink-0">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: tx.user.avatarColor }}
                  />
                  {tx.user.name}
                </span>
              )}
            </div>
            <p className="truncate text-xs text-slate-500 mt-0.5">
              {secondaryMeta}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <p
              className={`text-sm sm:text-[15px] font-bold tabular-nums leading-snug ${
                isIncome ? "text-emerald-600" : "text-slate-900"
              }`}
            >
              {isIncome ? "+" : "-"}
              {formatINR(tx.amountPaise)}
            </p>
            <p className="text-[11px] font-medium text-slate-400 mt-0.5">
              {modeLabel}
            </p>
          </div>

          {hasActions && (
            <ChevronDown
              className={`h-4 w-4 text-slate-300 transition-transform duration-150 ${
                expanded ? "rotate-180 text-slate-500" : ""
              }`}
            />
          )}
        </div>
      </div>

      {/* Expandable Action Strip */}
      {hasActions && expanded && (
        <div className="px-4 pb-3.5 pt-0.5 flex flex-wrap items-center gap-2">
          {onRepeat && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
                onRepeat(tx);
              }}
              className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-teal-700" />
              Repeat today
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
                onEdit(tx);
              }}
              className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5 text-slate-600" />
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
                onDelete(tx);
              }}
              className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-rose-200 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer ml-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
