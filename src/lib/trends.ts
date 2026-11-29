export interface TrendPoint {
  key: string; // YYYY-MM
  label: string; // e.g. "Nov"
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
}

export function getSixMonthWindow(endMonthKey: string) {
  const [y, m] = endMonthKey.split("-").map(Number);
  const months: Array<{ key: string; label: string }> = [];

  for (let offset = -5; offset <= 0; offset++) {
    const d = new Date(Date.UTC(y, m - 1 + offset, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
      2,
      "0"
    )}`;
    const label = d.toLocaleDateString("en-IN", {
      month: "short",
      timeZone: "UTC",
    });
    months.push({ key, label });
  }

  const start = new Date(Date.UTC(y, m - 6, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));
  return { months, start, end };
}

export function buildMonthlyTrends(
  rows: Array<{ type: string; amountPaise: number; date: Date }>,
  endMonthKey: string
): {
  trends: TrendPoint[];
  prevMonthExpensePaise: number;
  expenseDeltaPct: number | null;
} {
  const { months } = getSixMonthWindow(endMonthKey);
  const buckets = new Map<string, TrendPoint>(
    months.map((m) => [
      m.key,
      { key: m.key, label: m.label, incomePaise: 0, expensePaise: 0, netPaise: 0 },
    ])
  );

  for (const row of rows) {
    const key = row.date.toISOString().slice(0, 7);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (row.type === "INCOME") {
      bucket.incomePaise += row.amountPaise;
      bucket.netPaise += row.amountPaise;
    } else {
      bucket.expensePaise += row.amountPaise;
      bucket.netPaise -= row.amountPaise;
    }
  }

  const trends = Array.from(buckets.values());
  const current = trends[trends.length - 1];
  const prev = trends[trends.length - 2];

  const prevMonthExpensePaise = prev?.expensePaise ?? 0;
  const expenseDeltaPct =
    prev && prev.expensePaise > 0
      ? Math.round(
          ((current.expensePaise - prev.expensePaise) / prev.expensePaise) * 100
        )
      : null;

  return { trends, prevMonthExpensePaise, expenseDeltaPct };
}
