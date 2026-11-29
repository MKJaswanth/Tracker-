import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { parseDateInput, toPaise } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const existing = await prisma.transaction.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = transactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const { type, amountRupees, categoryId, paymentMode, note, date } = parsed.data;
  const amountPaise = toPaise(amountRupees);
  if (amountPaise <= 0) {
    return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 });
  }

  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      type,
      OR: [{ isDefault: true }, { userId: user.id }],
    },
  });

  if (!category) {
    return NextResponse.json({ error: "Selected category is invalid." }, { status: 400 });
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      type,
      amountPaise,
      categoryId: category.id,
      paymentMode,
      note: note || null,
      date: parseDateInput(date),
    },
    include: {
      category: {
        select: { id: true, name: true, icon: true, color: true, type: true },
      },
    },
  });

  return NextResponse.json({ transaction });
}

export async function DELETE(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const existing = await prisma.transaction.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  await prisma.transaction.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
