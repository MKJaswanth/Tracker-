import { SettingsClient } from "@/components/settings-client";
import { ProtectedSession } from "@/components/protected-shell";

export default function SettingsPage() {
  return (
    <ProtectedSession includeBudget>
      {({ user, vaultUnlocked }) => (
        <SettingsClient user={user} vaultUnlocked={vaultUnlocked} />
      )}
    </ProtectedSession>
  );
}
