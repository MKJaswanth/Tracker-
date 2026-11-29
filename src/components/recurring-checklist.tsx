"use client";

import * as React from "react";
import { CalendarClock, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { Alert, Button, Card, Input } from "./ui/primitives";
import { CategoryIcon } from "./category-icon";
import { useToast } from "./ui/toast";
import { formatINR } from "@/lib/format";
import { getCachedCategories, cacheCategories } from "@/lib/offline-sync";
import { PAYMENT_MODES, type TransactionType } from "@/lib/validation";
import type { CategoryOption } from "./transaction-sheet";

export interface RecurringEntry {
  id: string;
  title: string;
  type: "INCOME" | "EXPENSE";
  amountPaise: number;
  categoryId: string;
  paymentMode: string;
  dayOfMonth: number;
  loggedThisMonth: boolean;
  loggedTransactionId: string | null;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    type: string;
  };
}

function ordinalDay(d: number): string {
  if (d >= 11 && d <= 13) return `${d}th`;
  const last = d % 10;
  if (last === 1) return `${d}st`;
  if (last === 2) return `${d}nd`;
  if (last === 3) return `${d}rd`;
  return `${d}th`;
}

export function RecurringChecklist({
  userId,
  monthKey,
  onLogged,
}: {
  userId: string;
  monthKey: string;
  onLogged: () => void;
}) {
  const { toast } = useToast();
  const [items, setItems] = React.useState<RecurringEntry[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [loggingId, setLoggingId] = React.useState<string | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);

  const loadRecurring = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/recurring?month=${monthKey}`);
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
      }
    } finally {
      setLoaded(true);
    }
  }, [monthKey]);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/recurring?month=${monthKey}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setItems(d.items || []);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [monthKey]);

  React.useEffect(() => {
    const handler = () => loadRecurring();
    window.addEventListener("ft:tx-updated", handler);
    return () => window.removeEventListener("ft:tx-updated", handler);
  }, [loadRecurring]);

  async function handleLogNow(item: RecurringEntry) {
    setLoggingId(item.id);
    try {
      const res = await fetch(`/api/recurring/${item.id}/log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: monthKey }),
      });
      if (res.ok) {
        toast(`Logged ${item.title} • ${formatINR(item.amountPaise)}`);
        await loadRecurring();
        onLogged();
      } else {
        toast("Could not log recurring entry", "error");
      }
    } catch {
      toast("Connect online to log recurring template", "error");
    } finally {
      setLoggingId(null);
    }
  }

  async function handleDelete(item: RecurringEntry) {
    const res = await fetch(`/api/recurring/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`Removed template "${item.title}"`);
      loadRecurring();
    }
  }

  if (!loaded && items.length === 0) return null;

  const loggedCount = items.filter((i) => i.loggedThisMonth).length;

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-teal-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Monthly bills &amp; fixed
              </h2>
              {items.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  {loggedCount} of {items.length} logged this month
                </p>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add fixed
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              Save Rent, Wi-Fi, Electricity, or Salary once and log in 1 tap
              each month.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const isLogging = loggingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: `${item.category.color}14`,
                        borderColor: `${item.category.color}30`,
                        color: item.category.color,
                      }}
                    >
                      <CategoryIcon
                        icon={item.category.icon}
                        className="h-4 w-4"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {ordinalDay(item.dayOfMonth)} •{" "}
                        {item.type === "INCOME" ? "+" : "-"}
                        {formatINR(item.amountPaise)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.loggedThisMonth ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                        <Check className="h-3 w-3" />
                        Logged
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isLogging}
                        onClick={() => handleLogNow(item)}
                      >
                        {isLogging ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Log now"
                        )}
                      </Button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      title="Delete recurring template"
                      aria-label="Delete recurring template"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {modalOpen && (
        <AddRecurringModal
          userId={userId}
          onClose={() => setModalOpen(false)}
          onCreated={() => {
            setModalOpen(false);
            loadRecurring();
          }}
        />
      )}
    </>
  );
}

function AddRecurringModal({
  userId,
  onClose,
  onCreated,
}: {
  userId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const [categories, setCategories] = React.useState<CategoryOption[]>(() =>
    getCachedCategories(userId)
  );
  const [type, setType] = React.useState<TransactionType>("EXPENSE");
  const [title, setTitle] = React.useState("");
  const [amountRupees, setAmountRupees] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [paymentMode, setPaymentMode] = React.useState("UPI");
  const [dayOfMonth, setDayOfMonth] = React.useState("1");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d && Array.isArray(d.categories)) {
          setCategories(d.categories);
          cacheCategories(userId, d.categories);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  const filteredCategories = React.useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const selectedCategoryId = React.useMemo(() => {
    if (filteredCategories.some((c) => c.id === categoryId)) return categoryId;
    return filteredCategories[0]?.id ?? "";
  }, [filteredCategories, categoryId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          amountRupees: Number(amountRupees),
          categoryId: selectedCategoryId,
          paymentMode,
          dayOfMonth: Number(dayOfMonth),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Could not save recurring item");
        return;
      }
      toast(`Added "${title}" to monthly checklist`);
      onCreated();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">
            Add monthly recurring item
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(["EXPENSE", "INCOME"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setType(item)}
                className={`h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                  type === item
                    ? item === "EXPENSE"
                      ? "bg-white text-rose-600 shadow-2xs"
                      : "bg-white text-emerald-600 shadow-2xs"
                    : "text-slate-500"
                }`}
              >
                {item === "EXPENSE" ? "Monthly Bill / Expense" : "Monthly Income"}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Title
            </label>
            <Input
              placeholder={
                type === "EXPENSE" ? "e.g. Home Rent, Wi-Fi" : "e.g. Salary"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount (₹)
              </label>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                placeholder="e.g. 12000"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Due day (1–31)
              </label>
              <Input
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment mode
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <Button type="submit" size="lg" className="w-full" disabled={saving}>
            {saving ? "Saving..." : "Save recurring item"}
          </Button>
        </form>
      </div>
    </div>
  );
}
