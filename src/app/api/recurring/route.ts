import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getMonthInfo, toPaise } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { recurringSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const month = getMonthInfo(request.nextUrl.searchParams.get("month"));

  const [items, loggedRows] = await Promise.all([
    prisma.recurringItem.findMany({
      where: { userId: user.id },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true, type: true },
        },
      },
      orderBy: [{ dayOfMonth: "asc" }, { createdAt: "asc" }],
    }),
    prisma.transaction.findMany({
      where: {
        userId: user.id,
        recurringId: { not: null },
        date: {
          gte: month.start,
          lt: month.end,
        },
      },
      select: {
        id: true,
        recurringId: true,
      },
    }),
  ]);

  const loggedMap = new Map(
    loggedRows
      .filter((r): r is { id: string; recurringId: string } => Boolean(r.recurringId))
      .map((r) => [r.recurringId, r.id])
  );

  return NextResponse.json({
    month: month.key,
    items: items.map((item) => ({
      ...item,
      loggedThisMonth: loggedMap.has(item.id),
      loggedTransactionId: loggedMap.get(item.id) || null,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = recurringSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid recurring item" },
      { status: 400 }
    );
  }

  const { title, type, amountRupees, categoryId, paymentMode, dayOfMonth } =
    parsed.data;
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

  const item = await prisma.recurringItem.create({
    data: {
      userId: user.id,
      title,
      type,
      amountPaise,
      categoryId: category.id,
      paymentMode,
      dayOfMonth,
    },
    include: {
      category: {
        select: { id: true, name: true, icon: true, color: true, type: true },
      },
    },
  });

  return NextResponse.json({ item }, { status: 201 });
}
