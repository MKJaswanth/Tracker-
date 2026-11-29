import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, isVaultUnlockedForUser } from "@/lib/auth";
import { getMonthInfo } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { buildMonthlyTrends, getSixMonthWindow } from "@/lib/trends";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const unlocked = await isVaultUnlockedForUser(user.id);
  if (!unlocked) {
    return NextResponse.json(
      { error: "Family Space is locked", locked: true },
      { status: 403 }
    );
  }

  const { searchParams } = request.nextUrl;
  const monthParam = searchParams.get("month");
  const memberId = searchParams.get("memberId");
  const typeParam = searchParams.get("type");
  const categoryId = searchParams.get("categoryId");
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  const month = getMonthInfo(monthParam);
  const sixMonths = getSixMonthWindow(month.key);

  const [settings, allMembers, monthTransactions, trendRows] = await Promise.all([
    prisma.familySettings.findUnique({
      where: { id: 1 },
      select: { familyName: true },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        avatarColor: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.transaction.findMany({
      where: {
        date: {
          gte: month.start,
          lt: month.end,
        },
      },
      include: {
        user: {
          select: { id: true, name: true, username: true, avatarColor: true },
        },
        category: {
          select: { id: true, name: true, icon: true, color: true, type: true },
        },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.transaction.findMany({
      where: {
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

  const memberStatsMap = new Map(
    allMembers.map((m) => [
      m.id,
      {
        ...m,
        incomePaise: 0,
        expensePaise: 0,
        netPaise: 0,
        count: 0,
      },
    ])
  );

  const categoryMap = new Map<
    string,
    { id: string; name: string; color: string; icon: string; amountPaise: number; count: number }
  >();

  for (const tx of monthTransactions) {
    const memberStat = memberStatsMap.get(tx.userId);
    if (tx.type === "INCOME") {
      incomePaise += tx.amountPaise;
      if (memberStat) {
        memberStat.incomePaise += tx.amountPaise;
        memberStat.netPaise += tx.amountPaise;
        memberStat.count += 1;
      }
    } else {
      expensePaise += tx.amountPaise;
      if (memberStat) {
        memberStat.expensePaise += tx.amountPaise;
        memberStat.netPaise -= tx.amountPaise;
        memberStat.count += 1;
      }

      const catEntry = categoryMap.get(tx.category.id);
      if (catEntry) {
        catEntry.amountPaise += tx.amountPaise;
        catEntry.count += 1;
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

  const filteredTransactions = monthTransactions.filter((tx) => {
    if (memberId && tx.userId !== memberId) return false;
    if (typeParam && (typeParam === "INCOME" || typeParam === "EXPENSE") && tx.type !== typeParam) {
      return false;
    }
    if (categoryId && tx.categoryId !== categoryId) return false;
    if (q) {
      const noteMatch = (tx.note || "").toLowerCase().includes(q);
      const catMatch = tx.category.name.toLowerCase().includes(q);
      const memberMatch = tx.user.name.toLowerCase().includes(q);
      if (!noteMatch && !catMatch && !memberMatch) return false;
    }
    return true;
  });

  return NextResponse.json({
    locked: false,
    familyName: settings?.familyName || "Family Ledger",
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
    members: Array.from(memberStatsMap.values()),
    categoryBreakdown: Array.from(categoryMap.values()).sort(
      (a, b) => b.amountPaise - a.amountPaise
    ),
    trends: trendSummary.trends,
    prevMonthExpensePaise: trendSummary.prevMonthExpensePaise,
    expenseDeltaPct: trendSummary.expenseDeltaPct,
    transactions: filteredTransactions,
  });
}
