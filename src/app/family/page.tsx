import { FamilyClient } from "@/components/family-client";
import { ProtectedSession } from "@/components/protected-shell";

export default function FamilyPage() {
  return (
    <ProtectedSession>
      {({ user, vaultUnlocked }) => (
        <FamilyClient user={user} initialUnlocked={vaultUnlocked} />
      )}
    </ProtectedSession>
  );
}
