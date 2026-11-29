"use client";

import * as React from "react";
import { Loader2, X } from "lucide-react";
import { Alert, Button, Input } from "./ui/primitives";
import { DatePicker } from "./ui/date-picker";
import { useToast } from "./ui/toast";
import { CategoryIcon } from "./category-icon";
import { toDateInputValue } from "@/lib/format";
import {
  cacheCategories,
  getCachedCategories,
  queueCreateTransaction,
  queueUpdateTransaction,
} from "@/lib/offline-sync";
import { PAYMENT_MODES, type TransactionType } from "@/lib/validation";
import type { TransactionItem } from "./transaction-row";

export interface CategoryOption {
  id: string;
  name: string;
  type: string;
  icon: string;
  color: string;
  isDefault: boolean;
}

const QUICK_AMOUNTS = [100, 500, 1000, 2000] as const;

export function TransactionSheet({
  userId,
  open,
  onClose,
  onSaved,
  editingTx,
  duplicateTx,
  initialType = "EXPENSE",
}: {
  userId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingTx?: TransactionItem | null;
  duplicateTx?: TransactionItem | null;
  initialType?: TransactionType;
}) {
  if (!open) return null;

  return (
    <TransactionSheetForm
      key={`${editingTx?.id ?? duplicateTx?.id ?? "new"}-${initialType}`}
      userId={userId}
      onClose={onClose}
      onSaved={onSaved}
      editingTx={editingTx}
      duplicateTx={duplicateTx}
      initialType={initialType}
    />
  );
}

function TransactionSheetForm({
  userId,
  onClose,
  onSaved,
  editingTx,
  duplicateTx,
  initialType,
}: {
  userId: string;
  onClose: () => void;
  onSaved: () => void;
  editingTx?: TransactionItem | null;
  duplicateTx?: TransactionItem | null;
  initialType: TransactionType;
}) {
  const { toast } = useToast();
  const seedTx = editingTx ?? duplicateTx ?? null;
  const [categories, setCategories] = React.useState<CategoryOption[]>(() =>
    getCachedCategories(userId)
  );
  const [type, setType] = React.useState<TransactionType>(
    seedTx?.type ?? initialType
  );
  const [amountRupees, setAmountRupees] = React.useState(
    seedTx ? String(seedTx.amountPaise / 100) : ""
  );
  const [categoryId, setCategoryId] = React.useState(
    seedTx?.categoryId ?? ""
  );
  const [paymentMode, setPaymentMode] = React.useState(
    seedTx?.paymentMode ?? "UPI"
  );
  const [date, setDate] = React.useState(
    editingTx ? toDateInputValue(editingTx.date) : toDateInputValue()
  );
  const [note, setNote] = React.useState(seedTx?.note ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.categories)) {
          setCategories(data.categories);
          cacheCategories(userId, data.categories);
        }
      })
      .catch(() => {
        if (active) {
          const cached = getCachedCategories(userId);
          if (cached.length > 0) setCategories(cached);
        }
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const filteredCategories = React.useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const selectedCategoryId = React.useMemo(() => {
    if (filteredCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return filteredCategories[0]?.id ?? "";
  }, [filteredCategories, categoryId]);

  function addQuickAmount(delta: number) {
    const current = Number(amountRupees) || 0;
    setAmountRupees(String(current + delta));
  }

  function saveToOfflineQueue(
    payload: {
      type: TransactionType;
      amountRupees: number;
      categoryId: string;
      paymentMode: string;
      date: string;
      note: string;
    },
    selectedCat: CategoryOption
  ) {
    if (editingTx) {
      queueUpdateTransaction(userId, editingTx.id, payload, selectedCat);
    } else {
      queueCreateTransaction(userId, payload, selectedCat);
    }
    toast("Saved offline • Will sync when online");
    window.dispatchEvent(new CustomEvent("ft:tx-updated"));
    onSaved();
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const parsedAmount = Number(amountRupees);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount in ₹");
      return;
    }
    const selectedCat = filteredCategories.find(
      (c) => c.id === selectedCategoryId
    );
    if (!selectedCat) {
      setError("Pick a category (connect once online to load categories)");
      return;
    }

    const payload = {
      type,
      amountRupees: parsedAmount,
      categoryId: selectedCat.id,
      paymentMode,
      date,
      note: note.trim(),
    };

    // Save locally immediately if offline or editing an unsynced local entry
    if (
      (typeof navigator !== "undefined" && !navigator.onLine) ||
      editingTx?.id.startsWith("offline_")
    ) {
      saveToOfflineQueue(payload, selectedCat);
      return;
    }

    setSaving(true);
    try {
      const url = editingTx
        ? `/api/transactions/${editingTx.id}`
        : "/api/transactions";
      const method = editingTx ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save entry");
        return;
      }

      toast(
        editingTx
          ? `Updated ${selectedCat.name} • ₹${parsedAmount.toLocaleString("en-IN")}`
          : `Saved ${selectedCat.name} • ₹${parsedAmount.toLocaleString("en-IN")}`
      );

      window.dispatchEvent(new CustomEvent("ft:tx-updated"));
      onSaved();
      onClose();
    } catch {
      // Network dropped mid-request: fall back to offline queue seamlessly
      saveToOfflineQueue(payload, selectedCat);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs animate-backdrop-in p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-3xl bg-white shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto animate-sheet-up transition-all">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 pt-3 pb-3.5 border-b border-slate-100 rounded-t-[28px] sm:rounded-t-3xl">
          <div className="mx-auto h-1.5 w-12 rounded-full bg-slate-200 mb-3 sm:hidden" />
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {editingTx ? "Edit entry" : duplicateTx ? "Repeat entry" : "New entry"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:scale-90 transition-all cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Expense / Income Segmented Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100/90 p-1">
            {(["EXPENSE", "INCOME"] as const).map((item) => {
              const active = type === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setType(item)}
                  className={`h-10 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    active
                      ? item === "EXPENSE"
                        ? "bg-white text-rose-600 shadow-xs"
                        : "bg-white text-emerald-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item === "EXPENSE" ? "Expense" : "Income"}
                </button>
              );
            })}
          </div>

          {/* Big Amount Input + Quick Increment Chips */}
          <div className="space-y-2">
            <div className="relative flex items-center group">
              <span className="absolute left-3.5 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-600 group-focus-within:bg-teal-50 group-focus-within:text-teal-700 transition-colors">
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                autoFocus
                placeholder="0"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="h-16 w-full rounded-2xl border border-slate-200 bg-slate-50/60 pl-15 pr-4 text-3xl font-extrabold tabular-nums text-slate-900 placeholder:text-slate-300 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-600/10 transition-all"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => addQuickAmount(amt)}
                  className="flex-1 h-8.5 rounded-xl border border-slate-200 bg-white text-[11px] font-bold tabular-nums text-slate-700 hover:bg-slate-50 hover:border-slate-300 active:scale-95 transition-all cursor-pointer shadow-2xs"
                >
                  +₹{amt.toLocaleString("en-IN")}
                </button>
              ))}
            </div>
          </div>

          {/* Category Grid with Tactile Pastel Badges */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {filteredCategories.map((cat) => {
                const selected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`group relative flex flex-col items-start gap-1.5 rounded-2xl border p-2.5 text-left transition-all cursor-pointer active:scale-95 ${
                      selected
                        ? "border-teal-700 bg-teal-50/80 text-teal-950 ring-2 ring-teal-600/25 shadow-xs scale-[1.02]"
                        : "border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70"
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-xl text-white shadow-xs group-hover:scale-105 transition-transform"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon icon={cat.icon} className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold leading-tight line-clamp-1">
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Mode */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Payment mode
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENT_MODES.map((m) => {
                const active = paymentMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMode(m.value)}
                    className={`h-9.5 rounded-xl border text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date Picker */}
          <DatePicker value={date} onChange={setDate} />

          {/* Note */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Note (optional)
            </label>
            <Input
              type="text"
              maxLength={120}
              placeholder={
                type === "EXPENSE"
                  ? "e.g. D-Mart groceries, Auto"
                  : "e.g. Monthly salary"
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <Button
            type="submit"
            size="lg"
            disabled={saving}
            className={`w-full rounded-2xl h-12 text-sm font-bold shadow-md active:scale-[0.98] transition-all ${
              type === "EXPENSE"
                ? "bg-rose-600 hover:bg-rose-700 shadow-rose-900/15"
                : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-900/15"
            }`}
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : editingTx ? (
              "Update entry"
            ) : type === "EXPENSE" ? (
              "Save expense"
            ) : (
              "Save income"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
