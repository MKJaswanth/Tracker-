import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { changeVaultPasswordSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only the family admin can update Family Space settings." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = changeVaultPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const settings = await prisma.familySettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    return NextResponse.json({ error: "Family settings missing" }, { status: 500 });
  }

  const valid = await bcrypt.compare(
    parsed.data.currentVaultPassword,
    settings.vaultPasswordHash
  );
  if (!valid) {
    return NextResponse.json(
      { error: "Current Family Space password is incorrect." },
      { status: 400 }
    );
  }

  const vaultPasswordHash = await bcrypt.hash(parsed.data.newVaultPassword, 10);
  await prisma.familySettings.update({
    where: { id: 1 },
    data: {
      vaultPasswordHash,
      ...(parsed.data.familyName ? { familyName: parsed.data.familyName } : {}),
    },
  });

  return NextResponse.json({ ok: true });
}
