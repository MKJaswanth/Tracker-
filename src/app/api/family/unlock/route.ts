import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionUser, setVaultCookie } from "@/lib/auth";
import { ensureDefaultSetup } from "@/lib/ensure-setup";
import { prisma } from "@/lib/prisma";
import { vaultUnlockSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureDefaultSetup();

  const body = await request.json();
  const parsed = vaultUnlockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Password is required" },
      { status: 400 }
    );
  }

  const settings = await prisma.familySettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    return NextResponse.json({ error: "Family settings missing." }, { status: 500 });
  }

  const valid = await bcrypt.compare(parsed.data.password, settings.vaultPasswordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Incorrect Family Space password." },
      { status: 401 }
    );
  }

  await setVaultCookie(user.id);
  return NextResponse.json({ unlocked: true });
}
