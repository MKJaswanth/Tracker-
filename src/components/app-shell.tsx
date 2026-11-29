"use client";

import * as React from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  CloudOff,
  Home,
  IndianRupee,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { TransactionSheet } from "./transaction-sheet";
import type { TransactionItem } from "./transaction-row";
import { useToast } from "./ui/toast";
import { getPendingCount, syncOfflineQueue } from "@/lib/offline-sync";
import type { TransactionType } from "@/lib/validation";

export interface NavUser {
  id: string;
  name: string;
  username: string;
  role: string;
  avatarColor: string;
  monthlyBudgetPaise?: number | null;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function subscribeSyncState(cb: () => void) {
  window.addEventListener("ft:sync-state", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("ft:sync-state", cb);
    window.removeEventListener("storage", cb);
  };
}

function SidebarLinkIndicator({
  Icon,
  active,
}: {
  Icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <>
        <span className="fixed top-0 inset-x-0 z-50 h-0.5 bg-teal-600 animate-pulse" />
        <Loader2 className="h-4 w-4 text-teal-700 animate-spin" />
      </>
    );
  }
  return (
    <Icon className={`h-4 w-4 ${active ? "text-teal-700" : "text-slate-400"}`} />
  );
}

function MobileTabIcon({
  Icon,
  badge,
}: {
  Icon: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <>
        <span className="fixed top-0 inset-x-0 z-50 h-0.5 bg-teal-600 animate-pulse" />
        <Loader2 className="h-5 w-5 text-teal-700 animate-spin" />
      </>
    );
  }
  return (
    <div className="relative">
      <Icon className="h-5 w-5" />
      {badge}
    </div>
  );
}

export function AppShell({
  user,
  vaultUnlocked,
  children,
  onOpenAdd,
  sheetState,
}: {
  user: NavUser;
  vaultUnlocked: boolean;
  children: React.ReactNode;
  onOpenAdd?: (type?: TransactionType) => void;
  sheetState?: {
    open: boolean;
    editingTx: TransactionItem | null;
    duplicateTx?: TransactionItem | null;
    initialType?: TransactionType;
    close: () => void;
    onSaved: () => void;
  };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [localOpen, setLocalOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);

  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
    () => true
  );

  const pendingCount = React.useSyncExternalStore(
    subscribeSyncState,
    () => getPendingCount(user.id),
    () => 0
  );

  const runSync = React.useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (getPendingCount(user.id) === 0) return;

    setSyncing(true);
    try {
      const { synced } = await syncOfflineQueue(user.id);
      if (synced > 0) {
        toast(
          `Synced ${synced} offline ${synced === 1 ? "entry" : "entries"}`
        );
      }
    } finally {
      setSyncing(false);
    }
  }, [user.id, toast]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void runSync();
    }, 0);
    const onOnline = () => {
      void runSync();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void runSync();
      }
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [runSync]);

  const openAddModal = () => {
    if (onOpenAdd) {
      onOpenAdd("EXPENSE");
    } else {
      setLocalOpen(true);
    }
  };

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/history", label: "History", icon: Clock },
    { href: "/family", label: "Family", icon: Users, isVault: true },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const showSyncBanner = !isOnline || syncing || pendingCount > 0;

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/90 bg-white">
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <IndianRupee className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900 leading-none">
                Family Ledger
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Personal INR</p>
            </div>
          </div>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={openAddModal}
            className="w-full h-10 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New entry
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-slate-100 text-slate-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <SidebarLinkIndicator Icon={item.icon} active={active} />
                  {item.label}
                </span>
                {item.isVault &&
                  (vaultUnlocked ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  ))}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                @{user.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 backdrop-blur-xs px-4 h-14">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-white">
            <IndianRupee className="h-3.5 w-3.5 stroke-[2.5]" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Family Ledger
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: user.avatarColor }}
            />
            {user.name}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-60 pb-24 md:pb-10">
        <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-7">
          {showSyncBanner && (
            <div
              className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                !isOnline
                  ? "border-amber-200 bg-amber-50/90 text-amber-900"
                  : "border-teal-200 bg-teal-50/90 text-teal-900"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {!isOnline ? (
                  <CloudOff className="h-4 w-4 shrink-0 text-amber-700" />
                ) : (
                  <RefreshCw
                    className={`h-4 w-4 shrink-0 text-teal-700 ${
                      syncing ? "animate-spin" : ""
                    }`}
                  />
                )}
                <span className="truncate">
                  {!isOnline
                    ? pendingCount > 0
                      ? `Offline • ${pendingCount} ${
                          pendingCount === 1 ? "entry" : "entries"
                        } saved on device`
                      : "Offline mode • New entries will sync automatically"
                    : syncing
                      ? `Syncing ${pendingCount} offline ${
                          pendingCount === 1 ? "entry" : "entries"
                        }...`
                      : `${pendingCount} ${
                          pendingCount === 1 ? "entry" : "entries"
                        } waiting to sync`}
                </span>
              </div>

              {isOnline && pendingCount > 0 && !syncing && (
                <button
                  type="button"
                  onClick={runSync}
                  className="shrink-0 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Sync now
                </button>
              )}
            </div>
          )}

          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-xs px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium active:scale-95 transition-transform ${
              pathname === "/"
                ? "text-teal-700 font-semibold"
                : "text-slate-500"
            }`}
          >
            <MobileTabIcon Icon={Home} />
            Home
          </Link>

          <Link
            href="/history"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium active:scale-95 transition-transform ${
              pathname === "/history"
                ? "text-teal-700 font-semibold"
                : "text-slate-500"
            }`}
          >
            <MobileTabIcon Icon={Clock} />
            History
          </Link>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={openAddModal}
              aria-label="Add Entry"
              className="-mt-5 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-700 via-teal-600 to-emerald-500 text-white shadow-lg shadow-teal-900/25 ring-4 ring-white active:scale-90 hover:scale-105 transition-all cursor-pointer"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </button>
          </div>

          <Link
            href="/family"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium active:scale-95 transition-transform ${
              pathname === "/family"
                ? "text-teal-700 font-semibold"
                : "text-slate-500"
            }`}
          >
            <MobileTabIcon
              Icon={Users}
              badge={
                !vaultUnlocked ? (
                  <Lock className="h-2.5 w-2.5 absolute -top-0.5 -right-1.5 text-amber-600" />
                ) : null
              }
            />
            Family
          </Link>

          <Link
            href="/settings"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium active:scale-95 transition-transform ${
              pathname === "/settings"
                ? "text-teal-700 font-semibold"
                : "text-slate-500"
            }`}
          >
            <MobileTabIcon Icon={Settings} />
            Settings
          </Link>
        </div>
      </nav>

      {/* Controlled or Local Transaction Sheet */}
      {sheetState ? (
        <TransactionSheet
          userId={user.id}
          open={sheetState.open}
          editingTx={sheetState.editingTx}
          duplicateTx={sheetState.duplicateTx}
          initialType={sheetState.initialType}
          onClose={sheetState.close}
          onSaved={sheetState.onSaved}
        />
      ) : (
        <TransactionSheet
          userId={user.id}
          open={localOpen}
          onClose={() => setLocalOpen(false)}
          onSaved={() => {}}
        />
      )}
    </div>
  );
}
