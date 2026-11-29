import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getMonthInfo, parseDateInput, toPaise } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { buildMonthlyTrends, getSixMonthWindow } from "@/lib/trends";
import { transactionSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const monthParam = searchParams.get("month");
  const typeParam = searchParams.get("type");
  const categoryId = searchParams.get("categoryId");
  const paymentMode = searchParams.get("paymentMode");
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  const month = getMonthInfo(monthParam);
  const sixMonths = getSixMonthWindow(month.key);

  const [monthTransactions, trendRows] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: {
          gte: month.start,
          lt: month.end,
        },
      },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true, type: true },
        },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: {
          gte: sixMonths.start,
          lt: sixMonths.end,
        },
      },
      select: {
        type: true,
        amountPaise: true,
        date: true,
      },
    }),
  ]);

  const trendSummary = buildMonthlyTrends(trendRows, month.key);

  let incomePaise = 0;
  let expensePaise = 0;
  const categoryMap = new Map<
    string,
    { id: string; name: string; color: string; icon: string; amountPaise: number; count: number }
  >();

  for (const tx of monthTransactions) {
    if (tx.type === "INCOME") {
      incomePaise += tx.amountPaise;
    } else {
      expensePaise += tx.amountPaise;
      const existing = categoryMap.get(tx.category.id);
      if (existing) {
        existing.amountPaise += tx.amountPaise;
        existing.count += 1;
      } else {
        categoryMap.set(tx.category.id, {
          id: tx.category.id,
          name: tx.category.name,
          color: tx.category.color,
          icon: tx.category.icon,
          amountPaise: tx.amountPaise,
          count: 1,
        });
      }
    }
  }

  const filtered = monthTransactions.filter((tx) => {
    if (typeParam && (typeParam === "INCOME" || typeParam === "EXPENSE") && tx.type !== typeParam) {
      return false;
    }
    if (categoryId && tx.categoryId !== categoryId) return false;
    if (paymentMode && tx.paymentMode !== paymentMode) return false;
    if (q) {
      const noteMatch = (tx.note || "").toLowerCase().includes(q);
      const catMatch = tx.category.name.toLowerCase().includes(q);
      if (!noteMatch && !catMatch) return false;
    }
    return true;
  });

  const categoryBreakdown = Array.from(categoryMap.values()).sort(
    (a, b) => b.amountPaise - a.amountPaise
  );

  return NextResponse.json({
    month: {
      key: month.key,
      label: month.label,
      prevKey: month.prevKey,
      nextKey: month.nextKey,
    },
    summary: {
      incomePaise,
      expensePaise,
      netPaise: incomePaise - expensePaise,
      count: monthTransactions.length,
    },
    categoryBreakdown,
    trends: trendSummary.trends,
    prevMonthExpensePaise: trendSummary.prevMonthExpensePaise,
    expenseDeltaPct: trendSummary.expenseDeltaPct,
    transactions: filtered,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = transactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid transaction" },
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

  const transaction = await prisma.transaction.create({
    data: {
      userId: user.id,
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

  return NextResponse.json({ transaction }, { status: 201 });
}
