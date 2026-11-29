import { redirect } from "next/navigation";
import {
  getCurrentUser,
  getSessionUser,
  isVaultUnlockedForUser,
} from "@/lib/auth";
import type { NavUser } from "./app-shell";

export async function ProtectedSession({
  includeBudget = false,
  children,
}: {
  includeBudget?: boolean;
  children: (ctx: { user: NavUser; vaultUnlocked: boolean }) => React.ReactNode;
}) {
  const user = includeBudget
    ? await getCurrentUser()
    : await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  const vaultUnlocked = await isVaultUnlockedForUser(user.id);
  return <>{children({ user, vaultUnlocked })}</>;
}
