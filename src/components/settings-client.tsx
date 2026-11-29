"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Gauge, KeyRound, Plus, Shield, Tag, Users } from "lucide-react";
import { AppShell, type NavUser } from "./app-shell";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PasswordInput,
} from "./ui/primitives";
import { useToast } from "./ui/toast";
import type { CategoryOption } from "./transaction-sheet";
import { AVATAR_COLORS, type TransactionType } from "@/lib/validation";

interface MemberItem {
  id: string;
  name: string;
  username: string;
  role: string;
  avatarColor: string;
  createdAt: string;
}

export function SettingsClient({
  user,
  vaultUnlocked,
}: {
  user: NavUser;
  vaultUnlocked: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  // Monthly budget state
  const [budgetRupees, setBudgetRupees] = React.useState(
    user.monthlyBudgetPaise ? String(user.monthlyBudgetPaise / 100) : ""
  );
  const [savingBudget, setSavingBudget] = React.useState(false);

  // Custom category state
  const [categories, setCategories] = React.useState<CategoryOption[]>([]);
  const [catName, setCatName] = React.useState("");
  const [catType, setCatType] = React.useState<TransactionType>("EXPENSE");
  const [catColor, setCatColor] = React.useState<string>(AVATAR_COLORS[0]);
  const [catMsg, setCatMsg] = React.useState("");

  // Personal password state
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [pwMsg, setPwMsg] = React.useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Admin vault & member reset state
  const [currentVaultPassword, setCurrentVaultPassword] = React.useState("");
  const [newVaultPassword, setNewVaultPassword] = React.useState("");
  const [familyName, setFamilyName] = React.useState("");
  const [vaultMsg, setVaultMsg] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [members, setMembers] = React.useState<MemberItem[]>([]);
  const [resetTargetId, setResetTargetId] = React.useState<string | null>(null);
  const [memberNewPassword, setMemberNewPassword] = React.useState("");
  const [resettingMember, setResettingMember] = React.useState(false);

  const loadCategories = React.useCallback(async () => {
    const res = await fetch("/api/categories");
    if (res.ok) {
      const d = await res.json();
      setCategories(d.categories || []);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setCategories(d.categories || []);
      })
      .catch(() => {});

    if (user.role === "ADMIN") {
      fetch("/api/settings/members")
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          if (active && d) setMembers(d.members || []);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [user.role]);

  async function handleBudgetSave(clear = false) {
    setSavingBudget(true);
    try {
      const value = clear ? 0 : Number(budgetRupees || 0);
      const res = await fetch("/api/settings/budget", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ budgetRupees: value }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Could not update monthly limit", "error");
        return;
      }
      if (clear || !d.monthlyBudgetPaise) {
        setBudgetRupees("");
        toast("Monthly limit cleared");
      } else {
        toast(`Monthly limit set to ₹${value.toLocaleString("en-IN")}`);
      }
      router.refresh();
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setCatMsg("");
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName,
        type: catType,
        color: catColor,
        icon: "tag",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setCatMsg(d.error || "Could not add category");
      return;
    }
    setCatName("");
    setCatMsg("Category added!");
    toast("Custom category added");
    loadCategories();
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    const res = await fetch("/api/settings/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = await res.json();
    if (!res.ok) {
      setPwMsg({ ok: false, text: d.error || "Failed to update password" });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPwMsg({ ok: true, text: "Password updated successfully." });
    toast("Your password was updated");
  }

  async function handleVaultChange(e: React.FormEvent) {
    e.preventDefault();
    setVaultMsg(null);
    const res = await fetch("/api/settings/vault", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentVaultPassword,
        newVaultPassword,
        ...(familyName.trim() ? { familyName: familyName.trim() } : {}),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setVaultMsg({
        ok: false,
        text: d.error || "Failed to update Family Space settings",
      });
      return;
    }
    setCurrentVaultPassword("");
    setNewVaultPassword("");
    setFamilyName("");
    setVaultMsg({ ok: true, text: "Family Space password updated." });
    toast("Family Space password updated");
  }

  async function handleMemberPasswordReset(e: React.FormEvent, member: MemberItem) {
    e.preventDefault();
    setResettingMember(true);
    try {
      const res = await fetch(`/api/settings/members/${member.id}/reset-password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: memberNewPassword }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Could not reset password", "error");
        return;
      }
      toast(`Reset password for ${member.name}`);
      setResetTargetId(null);
      setMemberNewPassword("");
    } finally {
      setResettingMember(false);
    }
  }

  const customCategories = categories.filter((c) => !c.isDefault);

  return (
    <AppShell user={user} vaultUnlocked={vaultUnlocked}>
      <div className="space-y-5 max-w-2xl">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Settings
          </h1>
          <p className="text-xs text-slate-500">
            Manage your budget limit, custom categories, and family security
          </p>
        </div>

        {/* Profile Summary */}
        <Card className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-bold text-white"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">@{user.username}</p>
            </div>
          </div>
          <Badge
            className={
              user.role === "ADMIN"
                ? "bg-teal-50 text-teal-800 border border-teal-200"
                : "bg-slate-100 text-slate-700"
            }
          >
            {user.role === "ADMIN" ? "Family Admin" : "Member"}
          </Badge>
        </Card>

        {/* Monthly Spending Limit */}
        <Card className="p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Personal Monthly Spending Limit
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Track your monthly expenses against a target in ₹ on your Home
            dashboard.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                ₹
              </span>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder="e.g. 25000"
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value)}
                className="pl-8 tabular-nums"
              />
            </div>
            <Button
              type="button"
              disabled={savingBudget}
              onClick={() => handleBudgetSave(false)}
            >
              {savingBudget ? "Saving..." : "Save limit"}
            </Button>
            {budgetRupees && (
              <Button
                type="button"
                variant="outline"
                disabled={savingBudget}
                onClick={() => handleBudgetSave(true)}
              >
                Clear
              </Button>
            )}
          </div>
        </Card>

        {/* Custom Categories */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Custom Categories
            </h2>
          </div>

          <form
            onSubmit={handleAddCategory}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Name
              </label>
              <Input
                placeholder="e.g. Tuition, Pet Care"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Type
              </label>
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as TransactionType)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Color
              </label>
              <div className="flex items-center gap-1.5 h-11">
                {AVATAR_COLORS.slice(0, 4).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatColor(c)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      catColor === c ? "ring-2 ring-offset-2 ring-slate-900" : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
          </form>

          {catMsg && <p className="text-xs font-medium text-teal-700">{catMsg}</p>}

          {customCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {customCategories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.name} ({c.type === "INCOME" ? "In" : "Out"})
                </span>
              ))}
            </div>
          )}
        </Card>

        {/* Change Personal Password */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Change My Password
            </h2>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PasswordInput
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <PasswordInput
                placeholder="New password (min 4 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            {pwMsg && (
              <Alert variant={pwMsg.ok ? "success" : "error"}>
                {pwMsg.text}
              </Alert>
            )}
            <Button type="submit" variant="secondary">
              Update My Password
            </Button>
          </form>
        </Card>

        {/* Admin: Family Members & Password Reset */}
        {user.role === "ADMIN" && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-teal-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Family Members ({members.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">Admin controls</span>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
              {members.map((m) => {
                const isResetting = resetTargetId === m.id;
                return (
                  <div key={m.id} className="p-3.5 bg-white space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: m.avatarColor }}
                        >
                          {m.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {m.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            @{m.username} • {m.role === "ADMIN" ? "Admin" : "Member"}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setResetTargetId(isResetting ? null : m.id);
                          setMemberNewPassword("");
                        }}
                      >
                        {isResetting ? "Cancel" : "Reset password"}
                      </Button>
                    </div>

                    {isResetting && (
                      <form
                        onSubmit={(e) => handleMemberPasswordReset(e, m)}
                        className="flex flex-wrap items-center gap-2 pt-1"
                      >
                        <div className="flex-1 min-w-[180px]">
                          <PasswordInput
                            placeholder={`New password for ${m.name}`}
                            value={memberNewPassword}
                            onChange={(e) => setMemberNewPassword(e.target.value)}
                            autoFocus
                            required
                          />
                        </div>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={resettingMember}
                        >
                          {resettingMember ? "Saving..." : "Save"}
                        </Button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Family Space Vault Password (Admin) */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Family Space Vault Settings
            </h2>
          </div>

          {user.role !== "ADMIN" ? (
            <p className="text-xs text-slate-500">
              Only the Family Admin (the first registered member) can change the
              Family Space password or household name.
            </p>
          ) : (
            <form onSubmit={handleVaultChange} className="space-y-3">
              <Input
                type="text"
                placeholder="Household Name (optional, e.g. Sharma Family)"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PasswordInput
                  placeholder="Current Family Space password"
                  value={currentVaultPassword}
                  onChange={(e) => setCurrentVaultPassword(e.target.value)}
                  required
                />
                <PasswordInput
                  placeholder="New Family Space password"
                  value={newVaultPassword}
                  onChange={(e) => setNewVaultPassword(e.target.value)}
                  required
                />
              </div>
              {vaultMsg && (
                <Alert variant={vaultMsg.ok ? "success" : "error"}>
                  {vaultMsg.text}
                </Alert>
              )}
              <Button type="submit" variant="outline">
                Update Family Space Password
              </Button>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
