"use client";

import * as React from "react";
import { Download, Search } from "lucide-react";
import { AppShell, type NavUser } from "./app-shell";
import { MonthSwitcher } from "./month-switcher";
import { TransactionList } from "./transaction-list";
import type { TransactionItem } from "./transaction-row";
import type { CategoryOption } from "./transaction-sheet";
import { Button, Card, Input } from "./ui/primitives";
import { ConfirmDialog } from "./ui/confirm-dialog";
import { ListSkeleton } from "./route-skeleton";
import { useToast } from "./ui/toast";
import { downloadTransactionsCsv } from "@/lib/csv";
import { formatINR, getMonthInfo } from "@/lib/format";
import {
  cacheCategories,
  cacheMonthResponse,
  getCachedCategories,
  getCachedMonthResponse,
  mergeOfflineTransactions,
  queueDeleteTransaction,
  type MonthApiResponse,
} from "@/lib/offline-sync";
import { PAYMENT_MODES } from "@/lib/validation";

export function HistoryClient({
  user,
  vaultUnlocked,
}: {
  user: NavUser;
  vaultUnlocked: boolean;
}) {
  const { toast } = useToast();
  const [monthKey, setMonthKey] = React.useState(() => getMonthInfo().key);
  const [typeFilter, setTypeFilter] = React.useState<"" | "EXPENSE" | "INCOME">("");
  const [paymentFilter, setPaymentFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [categories, setCategories] = React.useState<CategoryOption[]>(() =>
    getCachedCategories(user.id)
  );
  const [monthData, setMonthData] = React.useState<MonthApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<TransactionItem | null>(null);
  const [duplicateTx, setDuplicateTx] = React.useState<TransactionItem | null>(null);
  const [deletingTx, setDeletingTx] = React.useState<TransactionItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && Array.isArray(d.categories)) {
          setCategories(d.categories);
          cacheCategories(user.id, d.categories);
        }
      })
      .catch(() => {
        if (active) {
          const cached = getCachedCategories(user.id);
          if (cached.length > 0) setCategories(cached);
        }
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const loadHistory = React.useCallback(
    async (targetMonth = monthKey) => {
      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const cached = getCachedMonthResponse(user.id, targetMonth);
          setMonthData(mergeOfflineTransactions(user.id, targetMonth, cached));
          return;
        }
        const res = await fetch(`/api/transactions?month=${targetMonth}`);
        if (res.ok) {
          const data = (await res.json()) as MonthApiResponse;
          cacheMonthResponse(user.id, targetMonth, data);
          setMonthData(mergeOfflineTransactions(user.id, targetMonth, data));
        } else {
          const cached = getCachedMonthResponse(user.id, targetMonth);
          setMonthData(mergeOfflineTransactions(user.id, targetMonth, cached));
        }
      } catch {
        const cached = getCachedMonthResponse(user.id, targetMonth);
        setMonthData(mergeOfflineTransactions(user.id, targetMonth, cached));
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
      setMonthData(mergeOfflineTransactions(user.id, monthKey, cached));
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
      .then((data) => {
        if (!active) return;
        if (data) {
          cacheMonthResponse(user.id, monthKey, data);
          setMonthData(mergeOfflineTransactions(user.id, monthKey, data));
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
    const handler = () => loadHistory();
    window.addEventListener("ft:tx-updated", handler);
    return () => window.removeEventListener("ft:tx-updated", handler);
  }, [loadHistory]);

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
          : "Deleted offline • Will sync when online"
      );
      setDeletingTx(null);
      loadHistory();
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
        loadHistory();
      } else {
        toast("Could not delete entry", "error");
      }
    } catch {
      queueDeleteTransaction(user.id, deletingTx.id);
      toast("Deleted offline • Will sync when online");
      setDeletingTx(null);
      loadHistory();
    } finally {
      setDeleting(false);
    }
  }

  const currentMonth = monthData?.month ?? getMonthInfo(monthKey);
  const monthLabel = currentMonth.label;
  const prevKey = currentMonth.prevKey;
  const nextKey = currentMonth.nextKey;

  const transactions = React.useMemo(() => {
    const all = monthData?.transactions ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((tx) => {
      if (typeFilter && tx.type !== typeFilter) return false;
      if (paymentFilter && tx.paymentMode !== paymentFilter) return false;
      if (categoryFilter && tx.categoryId !== categoryFilter) return false;
      if (q) {
        const noteMatch = (tx.note || "").toLowerCase().includes(q);
        const catMatch = tx.category.name.toLowerCase().includes(q);
        if (!noteMatch && !catMatch) return false;
      }
      return true;
    });
  }, [monthData, typeFilter, paymentFilter, categoryFilter, search]);

  const filteredTotals = React.useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === "INCOME") income += tx.amountPaise;
      else expense += tx.amountPaise;
    }
    return { income, expense };
  }, [transactions]);

  return (
    <AppShell
      user={user}
      vaultUnlocked={vaultUnlocked}
      onOpenAdd={() => {
        setEditingTx(null);
        setDuplicateTx(null);
        setSheetOpen(true);
      }}
      sheetState={{
        open: sheetOpen,
        editingTx,
        duplicateTx,
        close: () => {
          setSheetOpen(false);
          setEditingTx(null);
          setDuplicateTx(null);
        },
        onSaved: loadHistory,
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Your History
            </h1>
            <p className="text-xs text-slate-500">
              Search, filter, repeat, or export your entries
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MonthSwitcher
              label={monthLabel}
              monthKey={monthKey}
              onSelectMonth={(next) => setMonthKey(next)}
              onPrev={() => setMonthKey(prevKey)}
              onNext={() => setMonthKey(nextKey)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={transactions.length === 0}
              onClick={() => {
                downloadTransactionsCsv(
                  `personal-ledger-${monthKey}.csv`,
                  transactions
                );
                toast("Downloaded CSV");
              }}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="p-3.5 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              type="search"
              placeholder="Search note or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {[
                { value: "", label: "All" },
                { value: "EXPENSE", label: "Expenses" },
                { value: "INCOME", label: "Income" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setTypeFilter(opt.value as "" | "EXPENSE" | "INCOME")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === opt.value
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="">All Modes</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none max-w-[160px]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </Card>

        {/* Filtered Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
          <span>
            Showing <strong>{transactions.length}</strong>{" "}
            {transactions.length === 1 ? "entry" : "entries"}
          </span>
          <div className="flex items-center gap-4 tabular-nums">
            <span>
              In:{" "}
              <strong className="text-emerald-600">
                {formatINR(filteredTotals.income)}
              </strong>
            </span>
            <span>
              Out:{" "}
              <strong className="text-rose-600">
                {formatINR(filteredTotals.expense)}
              </strong>
            </span>
          </div>
        </div>

        {/* Ledger List */}
        <Card className="overflow-hidden">
          {loading ? (
            <ListSkeleton rows={6} />
          ) : transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No matching entries found for {monthLabel}.
            </div>
          ) : (
            <TransactionList
              transactions={transactions}
              onRepeat={(item) => {
                setEditingTx(null);
                setDuplicateTx(item);
                setSheetOpen(true);
              }}
              onEdit={(item) => {
                setDuplicateTx(null);
                setEditingTx(item);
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
