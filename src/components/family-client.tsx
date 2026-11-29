"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell, type NavUser } from "./app-shell";
import { MonthSwitcher } from "./month-switcher";
import { TransactionList } from "./transaction-list";
import { TrendChart } from "./trend-chart";
import type { TransactionItem } from "./transaction-row";
import { CategoryIcon } from "./category-icon";
import { Button, Card, Input, PasswordInput } from "./ui/primitives";
import { ListSkeleton } from "./route-skeleton";
import { useToast } from "./ui/toast";
import { AnimatedCounter } from "./ui/animated-counter";
import { downloadTransactionsCsv } from "@/lib/csv";
import { formatINR, getMonthInfo } from "@/lib/format";

interface FamilyMemberStat {
  id: string;
  name: string;
  username: string;
  role: string;
  avatarColor: string;
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
  count: number;
}

interface FamilyOverviewResponse {
  locked: false;
  familyName: string;
  month: { key: string; label: string; prevKey: string; nextKey: string };
  summary: {
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
    count: number;
  };
  members: FamilyMemberStat[];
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

export function FamilyClient({
  user,
  initialUnlocked,
}: {
  user: NavUser;
  initialUnlocked: boolean;
}) {
  const { toast } = useToast();
  const [unlocked, setUnlocked] = React.useState(initialUnlocked);
  const [vaultPassword, setVaultPassword] = React.useState("");
  const [unlocking, setUnlocking] = React.useState(false);
  const [unlockError, setUnlockError] = React.useState("");

  const [monthKey, setMonthKey] = React.useState(() => getMonthInfo().key);
  const [selectedMemberId, setSelectedMemberId] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"" | "EXPENSE" | "INCOME">("");
  const [search, setSearch] = React.useState("");
  const [data, setData] = React.useState<FamilyOverviewResponse | null>(null);
  const [loading, setLoading] = React.useState(false);

  const loadFamilyData = React.useCallback(async () => {
    if (!unlocked) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ month: monthKey });
      if (selectedMemberId) params.set("memberId", selectedMemberId);
      if (typeFilter) params.set("type", typeFilter);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/family/overview?${params.toString()}`);
      if (res.status === 403) {
        setUnlocked(false);
        setData(null);
        return;
      }
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [unlocked, monthKey, selectedMemberId, typeFilter, search]);

  React.useEffect(() => {
    const timer = setTimeout(loadFamilyData, 100);
    return () => clearTimeout(timer);
  }, [loadFamilyData]);

  React.useEffect(() => {
    const handler = () => loadFamilyData();
    window.addEventListener("ft:tx-updated", handler);
    return () => window.removeEventListener("ft:tx-updated", handler);
  }, [loadFamilyData]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setUnlockError("");
    setUnlocking(true);
    try {
      const res = await fetch("/api/family/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: vaultPassword }),
      });
      const resData = await res.json();
      if (!res.ok) {
        setUnlockError(resData.error || "Incorrect Family Space password");
        return;
      }
      setVaultPassword("");
      setUnlocked(true);
    } catch {
      setUnlockError("Network error. Try again.");
    } finally {
      setUnlocking(false);
    }
  }

  async function handleLock() {
    await fetch("/api/family/lock", { method: "POST" });
    setUnlocked(false);
    setData(null);
    setSelectedMemberId("");
  }

  const currentMonth = data?.month ?? getMonthInfo(monthKey);

  return (
    <AppShell user={user} vaultUnlocked={unlocked}>
      {!unlocked ? (
        <div className="max-w-md mx-auto pt-6 sm:pt-12">
          <Card className="p-6 sm:p-8 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/80">
              <Lock className="h-6 w-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-slate-900">
                Family Space Vault
              </h1>
              <p className="text-sm text-slate-500">
                Enter the Family Space password to view combined household
                income, expenses, and who spent what.
              </p>
            </div>

            <form onSubmit={handleUnlock} className="space-y-3 text-left">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Family Space Password
                </label>
                <PasswordInput
                  placeholder="Enter vault password"
                  value={vaultPassword}
                  onChange={(e) => setVaultPassword(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {unlockError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {unlockError}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={unlocking}
              >
                <Unlock className="h-4 w-4" />
                {unlocking ? "Verifying..." : "Unlock Family Space"}
              </Button>
            </form>

            <p className="text-[11px] text-slate-400">
              Auto-locks after 30 minutes or when you log out.
            </p>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {data?.familyName || "Family Space"}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="h-3 w-3" />
                  Unlocked
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Combined household overview across all family members
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MonthSwitcher
                label={currentMonth.label}
                monthKey={monthKey}
                onSelectMonth={(next) => setMonthKey(next)}
                onPrev={() => setMonthKey(currentMonth.prevKey)}
                onNext={() => setMonthKey(currentMonth.nextKey)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!data || data.transactions.length === 0}
                onClick={() => {
                  if (!data) return;
                  downloadTransactionsCsv(
                    `family-ledger-${monthKey}.csv`,
                    data.transactions,
                    true
                  );
                  toast("Downloaded Family CSV");
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">CSV</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleLock}>
                <Lock className="h-3.5 w-3.5" />
                Lock
              </Button>
            </div>
          </div>

          {/* Combined Luxury Summary Cards */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white p-5 sm:p-6 shadow-xl shadow-teal-950/20 border border-teal-800/40">
            {/* Ambient Radial Glows */}
            <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
            <div className="absolute -left-10 -bottom-10 h-44 w-44 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

            <div className="relative z-1 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium tracking-wide uppercase text-teal-300/80">
                  Family Net Savings • {currentMonth.label}
                </p>
                <div className="mt-1 flex items-baseline gap-1">
                  {loading && !data ? (
                    <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                      —
                    </span>
                  ) : (
                    <AnimatedCounter
                      valuePaise={data?.summary.netPaise ?? 0}
                      className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
                        (data?.summary.netPaise ?? 0) < 0 ? "text-rose-300" : "text-white"
                      }`}
                    />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-300/80">
                  {data?.summary.count ?? 0} total entries across all family members
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-teal-300">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            {/* Income & Expense Split Cards */}
            <div className="relative z-1 mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-3">
              <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-3 sm:p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/20">
                  <ArrowDownLeft className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-300/80">Household Income</p>
                  <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-300 truncate">
                    {loading && !data ? (
                      "—"
                    ) : (
                      <AnimatedCounter valuePaise={data?.summary.incomePaise ?? 0} />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-3 sm:p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 border border-rose-400/20">
                  <ArrowUpRight className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-300/80">Household Expenses</p>
                  <div className="text-sm sm:text-base font-bold tabular-nums text-white truncate">
                    {loading && !data ? (
                      "—"
                    ) : (
                      <AnimatedCounter valuePaise={data?.summary.expensePaise ?? 0} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 6-Month Household Trend */}
          {data?.trends && (
            <TrendChart
              trends={data.trends}
              expenseDeltaPct={data.expenseDeltaPct}
              title="Household 6-month trend"
            />
          )}

          {/* Member Breakdown */}
          {data && data.members.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Users className="h-4 w-4 text-teal-700" />
                  By Family Member
                </h2>
                {selectedMemberId && (
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId("")}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Show all members
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.members.map((member) => {
                  const selected = selectedMemberId === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() =>
                        setSelectedMemberId(selected ? "" : member.id)
                      }
                      className={`text-left rounded-2xl border p-4 transition-all cursor-pointer bg-white ${
                        selected
                          ? "border-teal-700 ring-2 ring-teal-700/15"
                          : "border-slate-200/80 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: member.avatarColor }}
                          >
                            {member.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {member.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {member.count}{" "}
                              {member.count === 1 ? "entry" : "entries"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-400">Net</p>
                          <p
                            className={`text-sm font-bold tabular-nums ${
                              member.netPaise >= 0
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {formatINR(member.netPaise)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-slate-500">
                          In:{" "}
                          <strong className="text-emerald-600">
                            {formatINR(member.incomePaise)}
                          </strong>
                        </span>
                        <span className="text-slate-500">
                          Out:{" "}
                          <strong className="text-rose-600">
                            {formatINR(member.expensePaise)}
                          </strong>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Family Category Breakdown */}
          {data && data.categoryBreakdown.length > 0 && (
            <Card className="p-4 sm:p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3.5">
                Combined Spending Categories
              </h2>
              <div className="space-y-3">
                {data.categoryBreakdown.slice(0, 6).map((cat) => {
                  const pct =
                    data.summary.expensePaise > 0
                      ? Math.round(
                          (cat.amountPaise / data.summary.expensePaise) * 100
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
                            <CategoryIcon icon={cat.icon} className="h-3 w-3" />
                          </span>
                          {cat.name}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {formatINR(cat.amountPaise)}{" "}
                          <span className="text-slate-400 font-normal">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full"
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

          {/* Combined Transactions */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Combined Family Ledger
                </h2>
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  {[
                    { value: "", label: "All" },
                    { value: "EXPENSE", label: "Expenses" },
                    { value: "INCOME", label: "Income" },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() =>
                        setTypeFilter(opt.value as "" | "EXPENSE" | "INCOME")
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        typeFilter === opt.value
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  placeholder="Search by member, category, or note..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {loading && !data ? (
              <ListSkeleton rows={5} />
            ) : !data || data.transactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No family entries found for {currentMonth.label}.
              </div>
            ) : (
              <TransactionList transactions={data.transactions} showMember />
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
