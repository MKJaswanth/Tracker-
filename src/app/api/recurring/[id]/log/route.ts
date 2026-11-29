import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getMonthInfo } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const item = await prisma.recurringItem.findUnique({
    where: { id },
    include: {
      category: {
        select: { id: true, name: true, icon: true, color: true, type: true },
      },
    },
  });

  if (!item || item.userId !== user.id) {
    return NextResponse.json({ error: "Recurring item not found" }, { status: 404 });
  }

  let monthKey: string | undefined;
  try {
    const body = await request.json();
    monthKey = typeof body?.month === "string" ? body.month : undefined;
  } catch {
    // Optional body
  }

  const month = getMonthInfo(monthKey);

  // Prevent duplicate double-tap logging for the same month
  const alreadyLogged = await prisma.transaction.findFirst({
    where: {
      userId: user.id,
      recurringId: item.id,
      date: {
        gte: month.start,
        lt: month.end,
      },
    },
  });

  if (alreadyLogged) {
    return NextResponse.json({ transaction: alreadyLogged, alreadyLogged: true });
  }

  const [y, m] = month.key.split("-").map(Number);
  const maxDayInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const clampedDay = Math.min(item.dayOfMonth, maxDayInMonth);
  const txDate = new Date(Date.UTC(y, m - 1, clampedDay, 0, 0, 0, 0));

  const transaction = await prisma.transaction.create({
    data: {
      userId: user.id,
      type: item.type,
      amountPaise: item.amountPaise,
      categoryId: item.categoryId,
      paymentMode: item.paymentMode,
      note: item.title,
      date: txDate,
      recurringId: item.id,
    },
    include: {
      category: {
        select: { id: true, name: true, icon: true, color: true, type: true },
      },
    },
  });

  return NextResponse.json({ transaction }, { status: 201 });
}
