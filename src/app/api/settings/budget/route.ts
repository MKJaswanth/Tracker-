import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { toPaise } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { budgetSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = budgetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid budget amount" },
      { status: 400 }
    );
  }

  const rupees = parsed.data.budgetRupees;
  const monthlyBudgetPaise = rupees && rupees > 0 ? toPaise(rupees) : null;

  await prisma.user.update({
    where: { id: user.id },
    data: { monthlyBudgetPaise },
  });

  return NextResponse.json({ monthlyBudgetPaise });
}
