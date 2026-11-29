import type { TransactionItem } from "@/components/transaction-row";
import type { CategoryOption } from "@/components/transaction-sheet";
import { getMonthInfo, parseDateInput, toPaise } from "./format";
import type { TrendPoint } from "./trends";

export interface TxPayload {
  type: "INCOME" | "EXPENSE";
  amountRupees: number;
  categoryId: string;
  paymentMode: string;
  date: string;
  note: string;
}

export type QueuedOp =
  | {
      queueId: string;
      kind: "CREATE";
      tempId: string;
      createdAt: number;
      payload: TxPayload;
      category: {
        id: string;
        name: string;
        icon: string;
        color: string;
        type: string;
      };
    }
  | {
      queueId: string;
      kind: "UPDATE";
      targetId: string;
      createdAt: number;
      payload: TxPayload;
      category: {
        id: string;
        name: string;
        icon: string;
        color: string;
        type: string;
      };
    }
  | {
      queueId: string;
      kind: "DELETE";
      targetId: string;
      createdAt: number;
    };

export interface MonthApiResponse {
  month: { key: string; label: string; prevKey: string; nextKey: string };
  summary: {
    incomePaise: number;
    expensePaise: number;
    netPaise: number;
    count: number;
  };
  categoryBreakdown: Array<{
    id: string;
    name: string;
    color: string;
    icon: string;
    amountPaise: number;
    count: number;
  }>;
  trends?: TrendPoint[];
  prevMonthExpensePaise?: number;
  expenseDeltaPct?: number | null;
  transactions: TransactionItem[];
}

const queueKey = (userId: string) => `ft_queue_v1:${userId}`;
const monthCacheKey = (userId: string, monthKey: string) =>
  `ft_cache_v1:${userId}:month:${monthKey}`;
const categoriesCacheKey = (userId: string) =>
  `ft_cache_v1:${userId}:categories`;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function notifySyncChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ft:sync-state"));
  }
}

export function getOfflineQueue(userId: string): QueuedOp[] {
  if (!canUseStorage() || !userId) return [];
  try {
    const raw = window.localStorage.getItem(queueKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(userId: string, items: QueuedOp[]) {
  if (!canUseStorage() || !userId) return;
  window.localStorage.setItem(queueKey(userId), JSON.stringify(items));
  notifySyncChange();
}

export function getPendingCount(userId: string): number {
  return getOfflineQueue(userId).length;
}

export function cacheCategories(userId: string, categories: CategoryOption[]) {
  if (!canUseStorage() || !userId) return;
  try {
    window.localStorage.setItem(
      categoriesCacheKey(userId),
      JSON.stringify(categories)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedCategories(userId: string): CategoryOption[] {
  if (!canUseStorage() || !userId) return [];
  try {
    const raw = window.localStorage.getItem(categoriesCacheKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function cacheMonthResponse(
  userId: string,
  monthKey: string,
  data: MonthApiResponse
) {
  if (!canUseStorage() || !userId) return;
  try {
    window.localStorage.setItem(
      monthCacheKey(userId, monthKey),
      JSON.stringify(data)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedMonthResponse(
  userId: string,
  monthKey: string
): MonthApiResponse {
  const info = getMonthInfo(monthKey);
  const empty: MonthApiResponse = {
    month: {
      key: info.key,
      label: info.label,
      prevKey: info.prevKey,
      nextKey: info.nextKey,
    },
    summary: { incomePaise: 0, expensePaise: 0, netPaise: 0, count: 0 },
    categoryBreakdown: [],
    transactions: [],
  };

  if (!canUseStorage() || !userId) return empty;
  try {
    const raw = window.localStorage.getItem(monthCacheKey(userId, monthKey));
    if (!raw) return empty;
    return JSON.parse(raw) as MonthApiResponse;
  } catch {
    return empty;
  }
}

export function queueCreateTransaction(
  userId: string,
  payload: TxPayload,
  category: CategoryOption
) {
  const queue = getOfflineQueue(userId);
  const now = Date.now();
  const tempId = `offline_${now}_${Math.random().toString(36).slice(2, 7)}`;
  queue.push({
    queueId: `q_${now}_${Math.random().toString(36).slice(2, 7)}`,
    kind: "CREATE",
    tempId,
    createdAt: now,
    payload,
    category: {
      id: category.id,
      name: category.name,
      icon: category.icon,
      color: category.color,
      type: category.type,
    },
  });
  saveOfflineQueue(userId, queue);
}

export function queueUpdateTransaction(
  userId: string,
  targetId: string,
  payload: TxPayload,
  category: CategoryOption
) {
  const queue = getOfflineQueue(userId);
  const catSummary = {
    id: category.id,
    name: category.name,
    icon: category.icon,
    color: category.color,
    type: category.type,
  };

  // If updating an unsynced local item, mutate its CREATE op directly
  const createIdx = queue.findIndex(
    (q) => q.kind === "CREATE" && q.tempId === targetId
  );
  if (createIdx >= 0) {
    const existing = queue[createIdx];
    if (existing.kind === "CREATE") {
      queue[createIdx] = {
        ...existing,
        payload,
        category: catSummary,
      };
      saveOfflineQueue(userId, queue);
      return;
    }
  }

  // Collapse prior UPDATE for the same server ID
  const filtered = queue.filter(
    (q) => !(q.kind === "UPDATE" && q.targetId === targetId)
  );
  const now = Date.now();
  filtered.push({
    queueId: `q_${now}_${Math.random().toString(36).slice(2, 7)}`,
    kind: "UPDATE",
    targetId,
    createdAt: now,
    payload,
    category: catSummary,
  });
  saveOfflineQueue(userId, filtered);
}

export function queueDeleteTransaction(userId: string, targetId: string) {
  const queue = getOfflineQueue(userId);

  // If deleting an unsynced item, just drop its queued CREATE
  if (targetId.startsWith("offline_")) {
    const next = queue.filter(
      (q) => !(q.kind === "CREATE" && q.tempId === targetId)
    );
    saveOfflineQueue(userId, next);
    return;
  }

  const withoutUpdates = queue.filter(
    (q) =>
      !(
        (q.kind === "UPDATE" || q.kind === "DELETE") &&
        q.targetId === targetId
      )
  );
  const now = Date.now();
  withoutUpdates.push({
    queueId: `q_${now}_${Math.random().toString(36).slice(2, 7)}`,
    kind: "DELETE",
    targetId,
    createdAt: now,
  });
  saveOfflineQueue(userId, withoutUpdates);
}

/**
 * Merges cached/fetched server transactions with pending offline queue items for a month
 * and recomputes summary + categoryBreakdown accurately.
 */
export function mergeOfflineTransactions(
  userId: string,
  monthKey: string,
  base: MonthApiResponse
): MonthApiResponse {
  const queue = getOfflineQueue(userId);
  if (queue.length === 0) return base;

  const deletedIds = new Set(
    queue.filter((q) => q.kind === "DELETE").map((q) => q.targetId)
  );
  const updatedMap = new Map(
    queue
      .filter((q): q is Extract<QueuedOp, { kind: "UPDATE" }> => q.kind === "UPDATE")
      .map((q) => [q.targetId, q])
  );

  const mergedList: TransactionItem[] = [];

  for (const tx of base.transactions) {
    if (deletedIds.has(tx.id)) continue;
    const upd = updatedMap.get(tx.id);
    if (upd) {
      const updatedDate = parseDateInput(upd.payload.date).toISOString();
      if (updatedDate.slice(0, 7) === monthKey) {
        mergedList.push({
          ...tx,
          type: upd.payload.type,
          amountPaise: toPaise(upd.payload.amountRupees),
          categoryId: upd.payload.categoryId,
          paymentMode: upd.payload.paymentMode,
          note: upd.payload.note || null,
          date: updatedDate,
          category: upd.category,
          pendingSync: true,
        });
      }
    } else {
      mergedList.push(tx);
    }
  }

  for (const op of queue) {
    if (op.kind !== "CREATE") continue;
    if (!op.payload.date.startsWith(monthKey)) continue;
    mergedList.push({
      id: op.tempId,
      type: op.payload.type,
      amountPaise: toPaise(op.payload.amountRupees),
      categoryId: op.payload.categoryId,
      paymentMode: op.payload.paymentMode,
      note: op.payload.note || null,
      date: parseDateInput(op.payload.date).toISOString(),
      category: op.category,
      pendingSync: true,
    });
  }

  mergedList.sort((a, b) => b.date.localeCompare(a.date));

  let incomePaise = 0;
  let expensePaise = 0;
  const catMap = new Map<
    string,
    {
      id: string;
      name: string;
      color: string;
      icon: string;
      amountPaise: number;
      count: number;
    }
  >();

  for (const tx of mergedList) {
    if (tx.type === "INCOME") {
      incomePaise += tx.amountPaise;
    } else {
      expensePaise += tx.amountPaise;
      const existing = catMap.get(tx.category.id);
      if (existing) {
        existing.amountPaise += tx.amountPaise;
        existing.count += 1;
      } else {
        catMap.set(tx.category.id, {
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

  return {
    month: base.month,
    summary: {
      incomePaise,
      expensePaise,
      netPaise: incomePaise - expensePaise,
      count: mergedList.length,
    },
    categoryBreakdown: Array.from(catMap.values()).sort(
      (a, b) => b.amountPaise - a.amountPaise
    ),
    trends: base.trends,
    prevMonthExpensePaise: base.prevMonthExpensePaise,
    expenseDeltaPct: base.expenseDeltaPct,
    transactions: mergedList,
  };
}

let activeSyncPromise: Promise<{ synced: number; failed: number }> | null = null;

/**
 * Replays queued offline operations sequentially against the server when online.
 */
export async function syncOfflineQueue(
  userId: string
): Promise<{ synced: number; failed: number }> {
  if (!userId || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: 0, failed: 0 };
  }
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    let synced = 0;
    let failed = 0;

    while (true) {
      const queue = getOfflineQueue(userId);
      if (queue.length === 0) break;
      if (typeof navigator !== "undefined" && !navigator.onLine) break;

      const item = queue[0];
      try {
        let ok = false;
        if (item.kind === "CREATE") {
          const res = await fetch("/api/transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          ok = res.ok || res.status === 400; // Drop permanently invalid 400 so queue isn't wedged
        } else if (item.kind === "UPDATE") {
          const res = await fetch(`/api/transactions/${item.targetId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload),
          });
          ok = res.ok || res.status === 404 || res.status === 400;
        } else if (item.kind === "DELETE") {
          const res = await fetch(`/api/transactions/${item.targetId}`, {
            method: "DELETE",
          });
          ok = res.ok || res.status === 404;
        }

        if (!ok) {
          failed += 1;
          break;
        }

        // Pop the completed item immediately so partial progress is durable
        const latest = getOfflineQueue(userId);
        saveOfflineQueue(
          userId,
          latest.filter((q) => q.queueId !== item.queueId)
        );
        synced += 1;
      } catch {
        failed += 1;
        break;
      }
    }

    if (synced > 0 && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ft:tx-updated"));
    }

    return { synced, failed };
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
