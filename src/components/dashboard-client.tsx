"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Lock,
  Minus,
  Plus,
} from "lucide-react";
import { AppShell, type NavUser } from "./app-shell";
import { MonthSwitcher } from "./month-switcher";
import { TransactionList } from "./transaction-list";
import { TrendChart } from "./trend-chart";
import { RecurringChecklist } from "./recurring-checklist";
import type { TransactionItem } from "./transaction-row";
import { CategoryIcon } from "./category-icon";
import { Button, Card } from "./ui/primitives";
import { ConfirmDialog } from "./ui/confirm-dialog";
import { ListSkeleton } from "./route-skeleton";
import { useToast } from "./ui/toast";
import { AnimatedCounter } from "./ui/animated-counter";
import { formatINR, getMonthInfo } from "@/lib/format";
import {
  cacheMonthResponse,
  getCachedMonthResponse,
  mergeOfflineTransactions,
  queueDeleteTransaction,
  type MonthApiResponse,
} from "@/lib/offline-sync";
import { PAYMENT_MODES, type TransactionType } from "@/lib/validation";

interface OverviewData {
  month: { key: string; label: string; prevKey: string; nextKey: string };
  summary: {
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
    count: number;
  };
  categoryBreakdown: Array<{
    id: string;
    name: string;
    color: string;
    icon: string;
    amountPaise: number;
    count: number;
  }>;
  trends?: Array<{
    key: string;
    label: string;
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
  }>;
  expenseDeltaPct?: number | null;
  transactions: TransactionItem[];
}

export function DashboardClient({
  user,
  vaultUnlocked,
}: {
  user: NavUser;
  vaultUnlocked: boolean;
}) {
  const { toast } = useToast();
  const [monthKey, setMonthKey] = React.useState(() => getMonthInfo().key);
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sheetType, setSheetType] = React.useState<TransactionType>("EXPENSE");
  const [editingTx, setEditingTx] = React.useState<TransactionItem | null>(null);
  const [duplicateTx, setDuplicateTx] = React.useState<TransactionItem | null>(
    null
  );

  const [deletingTx, setDeletingTx] = React.useState<TransactionItem | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  const loadData = React.useCallback(
    async (targetMonth = monthKey) => {
      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const cached = getCachedMonthResponse(user.id, targetMonth);
          setData(mergeOfflineTransactions(user.id, targetMonth, cached));
          return;
        }
        const res = await fetch(`/api/transactions?month=${targetMonth}`);
        if (res.ok) {
          const json = (await res.json()) as MonthApiResponse;
          cacheMonthResponse(user.id, targetMonth, json);
          setData(mergeOfflineTransactions(user.id, targetMonth, json));
        } else {
          const cached = getCachedMonthResponse(user.id, targetMonth);
          setData(mergeOfflineTransactions(user.id, targetMonth, cached));
        }
      } catch {
        const cached = getCachedMonthResponse(user.id, targetMonth);
        setData(mergeOfflineTransactions(user.id, targetMonth, cached));
      } finally {
        setLoading(false);
      }
    },
    [monthKey, user.id]
  );

  React.useEffect(() => {
    let active = true;
    const applyCached = () => {
      if (!active) return;
      const cached = getCachedMonthResponse(user.id, monthKey);
      setData(mergeOfflineTransactions(user.id, monthKey, cached));
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      Promise.resolve().then(() => {
        applyCached();
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    fetch(`/api/transactions?month=${monthKey}`)
      .then((res) => (res.ok ? (res.json() as Promise<MonthApiResponse>) : null))
      .then((json) => {
        if (!active) return;
        if (json) {
          cacheMonthResponse(user.id, monthKey, json);
          setData(mergeOfflineTransactions(user.id, monthKey, json));
        } else {
          applyCached();
        }
      })
      .catch(() => {
        applyCached();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [monthKey, user.id]);

  React.useEffect(() => {
    const handler = () => loadData();
    window.addEventListener("ft:tx-updated", handler);
    return () => window.removeEventListener("ft:tx-updated", handler);
  }, [loadData]);

  async function confirmDelete() {
    if (!deletingTx) return;
    if (
      (typeof navigator !== "undefined" && !navigator.onLine) ||
      deletingTx.id.startsWith("offline_")
    ) {
      queueDeleteTransaction(user.id, deletingTx.id);
      toast(
        deletingTx.id.startsWith("offline_")
          ? `Removed ${deletingTx.category.name}`
          : `Deleted offline • Will sync when online`
      );
      setDeletingTx(null);
      loadData();
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deletingTx.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast(`Deleted ${deletingTx.category.name}`);
        setDeletingTx(null);
        loadData();
      } else {
        toast("Could not delete entry", "error");
      }
    } catch {
      queueDeleteTransaction(user.id, deletingTx.id);
      toast("Deleted offline • Will sync when online");
      setDeletingTx(null);
      loadData();
    } finally {
      setDeleting(false);
    }
  }

  const currentMonthInfo = data?.month ?? getMonthInfo(monthKey);
  const summary = data?.summary ?? {
    incomePaise: 0,
    expensePaise: 0,
    netPaise: 0,
    count: 0,
  };
  const breakdown = data?.categoryBreakdown ?? [];
  const allMonthTransactions = React.useMemo(
    () => data?.transactions ?? [],
    [data]
  );
  const recentTransactions = allMonthTransactions.slice(0, 10);

  // Payment mode breakdown across month expenses
  const paymentBreakdown = React.useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of allMonthTransactions) {
      if (tx.type !== "EXPENSE") continue;
      map.set(tx.paymentMode, (map.get(tx.paymentMode) || 0) + tx.amountPaise);
      total += tx.amountPaise;
    }
    return PAYMENT_MODES.map((m) => {
      const paise = map.get(m.value) || 0;
      return {
        ...m,
        paise,
        pct: total > 0 ? Math.round((paise / total) * 100) : 0,
      };
    }).filter((m) => m.paise > 0);
  }, [allMonthTransactions]);

  const budgetPaise = user.monthlyBudgetPaise ?? 0;
  const budgetPct =
    budgetPaise > 0
      ? Math.round((summary.expensePaise / budgetPaise) * 100)
      : null;

  const spentRatio =
    summary.incomePaise > 0
      ? Math.min(100, Math.round((summary.expensePaise / summary.incomePaise) * 100))
      : summary.expensePaise > 0
        ? 100
        : 0;

  const savingsPct =
    summary.incomePaise > 0
      ? Math.round((summary.netPaise / summary.incomePaise) * 100)
      : null;

  return (
    <AppShell
      user={user}
      vaultUnlocked={vaultUnlocked}
      onOpenAdd={(type = "EXPENSE") => {
        setEditingTx(null);
        setDuplicateTx(null);
        setSheetType(type);
        setSheetOpen(true);
      }}
      sheetState={{
        open: sheetOpen,
        editingTx,
        duplicateTx,
        initialType: sheetType,
        close: () => {
          setSheetOpen(false);
          setEditingTx(null);
          setDuplicateTx(null);
        },
        onSaved: loadData,
      }}
    >
      <div className="space-y-4 sm:space-y-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {user.name}&apos;s Ledger
            </h1>
            <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5">
              <Lock className="h-3 w-3 text-teal-700" />
              Private to you
            </p>
          </div>

          <MonthSwitcher
            label={currentMonthInfo.label}
            monthKey={monthKey}
            onSelectMonth={(nextKey) => {
              setLoading(true);
              setMonthKey(nextKey);
            }}
            onPrev={() => {
              setLoading(true);
              setMonthKey(currentMonthInfo.prevKey);
            }}
            onNext={() => {
              setLoading(true);
              setMonthKey(currentMonthInfo.nextKey);
            }}
          />
        </div>

        {/* Unified Luxury Glassmorphism Cashflow Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white p-5 sm:p-6 shadow-xl shadow-teal-950/20 border border-teal-800/40">
          {/* Subtle Ambient Radial Glows */}
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-10 h-48 w-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

          <div className="relative z-1 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wide uppercase text-teal-300/80">
                Net balance • {currentMonthInfo.label}
              </p>
              <div className="mt-1 flex items-baseline gap-1">
                {loading && !data ? (
                  <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                    —
                  </span>
                ) : (
                  <AnimatedCounter
                    valuePaise={summary.netPaise}
                    className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
                      summary.netPaise < 0 ? "text-rose-300" : "text-white"
                    }`}
                  />
                )}
              </div>
            </div>

            {savingsPct !== null && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums backdrop-blur-md border ${
                  savingsPct >= 0
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                    : "bg-rose-500/20 text-rose-300 border-rose-400/30"
                }`}
              >
                {savingsPct >= 0
                  ? `${savingsPct}% saved`
                  : `${Math.abs(savingsPct)}% over`}
              </span>
            )}
          </div>

          {/* Income vs Expense / Monthly Budget Bar */}
          <div className="relative z-1 mt-4 space-y-2">
            {budgetPaise > 0 && budgetPct !== null ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-300/90 tabular-nums">
                    Monthly limit: {formatINR(summary.expensePaise)} /{" "}
                    {formatINR(budgetPaise)}
                  </span>
                  <Link
                    href="/settings"
                    className={`font-semibold tabular-nums hover:underline ${
                      budgetPct >= 100
                        ? "text-rose-300"
                        : budgetPct >= 80
                          ? "text-amber-300"
                          : "text-teal-300"
                    }`}
                  >
                    {budgetPct}% used
                  </Link>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      budgetPct >= 100
                        ? "bg-gradient-to-r from-rose-500 to-rose-400"
                        : budgetPct >= 80
                          ? "bg-gradient-to-r from-amber-500 to-amber-400"
                          : "bg-gradient-to-r from-teal-400 to-emerald-400"
                    }`}
                    style={{ width: `${Math.min(100, budgetPct)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      spentRatio >= 90
                        ? "bg-gradient-to-r from-rose-500 to-rose-400"
                        : "bg-gradient-to-r from-teal-400 to-emerald-400"
                    }`}
                    style={{ width: `${spentRatio}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-300/80 tabular-nums">
                  <span>
                    {summary.incomePaise > 0
                      ? `${spentRatio}% of income spent this month`
                      : "Set a monthly limit to track spending"}
                  </span>
                  <Link
                    href="/settings"
                    className="font-semibold text-teal-300 hover:text-teal-200 hover:underline"
                  >
                    Set limit
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Income / Expense Frosted Glass Panels */}
          <div className="relative z-1 mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-3 sm:p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/20">
                <ArrowDownLeft className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-300/80">Income</p>
                <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-300 truncate">
                  {loading && !data ? (
                    "—"
                  ) : (
                    <AnimatedCounter valuePaise={summary.incomePaise} />
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-3 sm:p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 border border-rose-400/20">
                <ArrowUpRight className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-300/80">Expenses</p>
                <div className="text-sm sm:text-base font-bold tabular-nums text-white truncate">
                  {loading && !data ? (
                    "—"
                  ) : (
                    <AnimatedCounter valuePaise={summary.expensePaise} />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Fast 1-Tap Entry Shortcuts with Tactile Micro-Interactions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setSheetType("EXPENSE");
              setSheetOpen(true);
            }}
            className="group flex items-center justify-center gap-2.5 h-12 rounded-2xl border border-rose-100/90 bg-gradient-to-r from-rose-50/70 via-white to-white text-xs font-semibold text-rose-950 hover:border-rose-200 hover:shadow-xs active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600 group-hover:scale-105 transition-transform">
              <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
            </span>
            Add expense
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setSheetType("INCOME");
              setSheetOpen(true);
            }}
            className="group flex items-center justify-center gap-2.5 h-12 rounded-2xl border border-emerald-100/90 bg-gradient-to-r from-emerald-50/70 via-white to-white text-xs font-semibold text-emerald-950 hover:border-emerald-200 hover:shadow-xs active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 group-hover:scale-105 transition-transform">
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            </span>
            Add income
          </button>
        </div>

        {/* 6-Month Cashflow Trend & Monthly Bills */}
        {data?.trends && (
          <TrendChart
            trends={data.trends}
            expenseDeltaPct={data.expenseDeltaPct}
            title="Your 6-month trend"
          />
        )}

        <RecurringChecklist
          userId={user.id}
          monthKey={monthKey}
          onLogged={loadData}
        />

        {/* Category & Payment Breakdown */}
        {(breakdown.length > 0 || paymentBreakdown.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {breakdown.length > 0 && (
              <Card className="p-4 sm:p-5 lg:col-span-7">
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Top spending
                  </h2>
                  <span className="text-[11px] text-slate-500">
                    {breakdown.length}{" "}
                    {breakdown.length === 1 ? "category" : "categories"}
                  </span>
                </div>
                <div className="space-y-3">
                  {breakdown.slice(0, 5).map((cat) => {
                    const pct =
                      summary.expensePaise > 0
                        ? Math.round(
                          (cat.amountPaise / summary.expensePaise) * 100
                        )
                        : 0;
                    return (
                      <div key={cat.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded-md text-white"
                              style={{ backgroundColor: cat.color }}
                            >
                              <CategoryIcon
                                icon={cat.icon}
                                className="h-3 w-3"
                              />
                            </span>
                            {cat.name}
                            <span className="text-[11px] text-slate-400">
                              ({cat.count})
                            </span>
                          </span>
                          <span className="font-semibold tabular-nums text-slate-900">
                            {formatINR(cat.amountPaise)}{" "}
                            <span className="text-slate-400 font-normal">
                              {pct}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(pct, 3)}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {paymentBreakdown.length > 0 && (
              <Card className="p-4 sm:p-5 lg:col-span-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-3.5">
                  Payment modes
                </h2>
                <div className="space-y-2.5">
                  {paymentBreakdown.map((mode) => (
                    <div
                      key={mode.value}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          {mode.label}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {mode.pct}%
                        </span>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-900">
                        {formatINR(mode.paise)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Recent Activity Grouped by Day */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent activity
            </h2>
            <Link
              href="/history"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              View all
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <ListSkeleton rows={5} />
          ) : recentTransactions.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-600">
                No entries in {currentMonthInfo.label}
              </p>
              <Button
                size="sm"
                onClick={() => {
                  setEditingTx(null);
                  setSheetType("EXPENSE");
                  setSheetOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add first entry
              </Button>
            </div>
          ) : (
            <TransactionList
              transactions={recentTransactions}
              onRepeat={(item) => {
                setEditingTx(null);
                setDuplicateTx(item);
                setSheetType(item.type);
                setSheetOpen(true);
              }}
              onEdit={(item) => {
                setDuplicateTx(null);
                setEditingTx(item);
                setSheetType(item.type);
                setSheetOpen(true);
              }}
              onDelete={(item) => setDeletingTx(item)}
            />
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete this entry?"
        description={
          deletingTx
            ? `Remove ${deletingTx.category.name} (${formatINR(
              deletingTx.amountPaise
            )})? This cannot be undone.`
            : ""
        }
        loading={deleting}
        onCancel={() => setDeletingTx(null)}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}
