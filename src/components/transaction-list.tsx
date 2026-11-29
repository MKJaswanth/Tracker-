"use client";

import * as React from "react";
import { TransactionRow, type TransactionItem } from "./transaction-row";
import { formatINR } from "@/lib/format";

function formatGroupDayLabel(dateIso: string): string {
  const key = dateIso.slice(0, 10);
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;

  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(yest.getDate()).padStart(2, "0")}`;

  if (key === todayKey) return "Today";
  if (key === yestKey) return "Yesterday";

  return new Date(dateIso).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function TransactionList({
  transactions,
  showMember = false,
  onRepeat,
  onEdit,
  onDelete,
}: {
  transactions: TransactionItem[];
  showMember?: boolean;
  onRepeat?: (tx: TransactionItem) => void;
  onEdit?: (tx: TransactionItem) => void;
  onDelete?: (tx: TransactionItem) => void;
}) {
  const groups = React.useMemo(() => {
    const result: Array<{
      dateKey: string;
      label: string;
      expenseDayPaise: number;
      incomeDayPaise: number;
      items: TransactionItem[];
    }> = [];

    for (const tx of transactions) {
      const dateKey = tx.date.slice(0, 10);
      let group = result.find((g) => g.dateKey === dateKey);
      if (!group) {
        group = {
          dateKey,
          label: formatGroupDayLabel(tx.date),
          expenseDayPaise: 0,
          incomeDayPaise: 0,
          items: [],
        };
        result.push(group);
      }
      if (tx.type === "EXPENSE") {
        group.expenseDayPaise += tx.amountPaise;
      } else {
        group.incomeDayPaise += tx.amountPaise;
      }
      group.items.push(tx);
    }

    return result;
  }, [transactions]);

  return (
    <div>
      {groups.map((group) => (
        <div key={group.dateKey}>
          <div className="flex items-center justify-between bg-slate-50/90 px-4 py-2 border-y border-slate-100 first:border-t-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </span>
            <div className="flex items-center gap-3 text-[11px] font-medium tabular-nums">
              {group.incomeDayPaise > 0 && (
                <span className="text-emerald-600">
                  +{formatINR(group.incomeDayPaise)}
                </span>
              )}
              {group.expenseDayPaise > 0 && (
                <span className="text-slate-500">
                  -{formatINR(group.expenseDayPaise)}
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {group.items.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                showMember={showMember}
                onRepeat={onRepeat}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
