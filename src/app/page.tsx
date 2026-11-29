import { DashboardClient } from "@/components/dashboard-client";
import { ProtectedSession } from "@/components/protected-shell";

export default function HomePage() {
  return (
    <ProtectedSession includeBudget>
      {({ user, vaultUnlocked }) => (
        <DashboardClient user={user} vaultUnlocked={vaultUnlocked} />
      )}
    </ProtectedSession>
  );
}
