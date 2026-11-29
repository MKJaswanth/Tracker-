import { NextResponse } from "next/server";
import { getSessionUser, isVaultUnlockedForUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, vaultUnlocked: false }, { status: 401 });
  }
  const vaultUnlocked = await isVaultUnlockedForUser(user.id);
  return NextResponse.json({ user, vaultUnlocked });
}
