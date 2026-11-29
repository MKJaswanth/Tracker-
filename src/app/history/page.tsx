import { HistoryClient } from "@/components/history-client";
import { ProtectedSession } from "@/components/protected-shell";

export default function HistoryPage() {
  return (
    <ProtectedSession>
      {({ user, vaultUnlocked }) => (
        <HistoryClient user={user} vaultUnlocked={vaultUnlocked} />
      )}
    </ProtectedSession>
  );
}
