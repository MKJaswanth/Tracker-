"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, User } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import {
  Alert,
  Button,
  InputWithIcon,
  Label,
  PasswordInput,
} from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [rememberMe, setRememberMe] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid username or password.");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthShell
      activeTab="login"
      title="Sign in"
      subtitle="Access your private income and expense ledger."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="login-username">Username</Label>
          <InputWithIcon
            id="login-username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="jaswanth"
            leftIcon={<User className="h-4 w-4" />}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="login-password">Password or PIN</Label>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter password"
            leftIcon={<KeyRound className="h-4 w-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <label className="flex items-center justify-between cursor-pointer select-none pt-0.5">
          <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-2 focus:ring-teal-600/20 cursor-pointer"
            />
            Remember me
          </span>
          <span className="text-[11px] text-slate-400">30 days</span>
        </label>

        {error && <Alert variant="error">{error}</Alert>}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
