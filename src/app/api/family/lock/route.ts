import { NextResponse } from "next/server";
import { clearVaultCookie, getSessionUser } from "@/lib/auth";

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await clearVaultCookie();
  return NextResponse.json({ unlocked: false });
}
