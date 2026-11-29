"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AtSign, KeyRound, Loader2, Ticket, User } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import {
  Alert,
  Button,
  InputWithIcon,
  Label,
  PasswordInput,
} from "@/components/ui/primitives";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [inviteCode, setInviteCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password, inviteCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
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
      activeTab="register"
      title="Create account"
      subtitle="Your entries stay private to you unless Family Space is unlocked."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <Label htmlFor="reg-name">Name</Label>
          <InputWithIcon
            id="reg-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Mom, Dad, Jaswanth"
            leftIcon={<User className="h-4 w-4" />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="reg-username">Username</Label>
          <InputWithIcon
            id="reg-username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="lowercase letters & numbers"
            leftIcon={<AtSign className="h-4 w-4" />}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            required
          />
        </div>

        <div>
          <Label htmlFor="reg-password">Password or PIN</Label>
          <PasswordInput
            id="reg-password"
            autoComplete="new-password"
            placeholder="Minimum 4 characters"
            leftIcon={<KeyRound className="h-4 w-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="reg-invite">Family Invite Code</Label>
          <InputWithIcon
            id="reg-invite"
            type="text"
            autoCapitalize="characters"
            placeholder="FAMILY2026"
            leftIcon={<Ticket className="h-4 w-4" />}
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            required
          />
        </div>

        {error && <Alert variant="error">{error}</Alert>}

        <Button
          type="submit"
          size="lg"
          className="w-full mt-1"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
