const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise into Indian Rupee display (e.g. ₹1,25,000 or ₹1,250.50).
 */
export function formatINR(
  paise: number,
  options?: { showPlus?: boolean; compact?: boolean }
): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = absPaise / 100;

  let formatted: string;
  if (options?.compact && rupees >= 100000) {
    if (rupees >= 10000000) {
      formatted = `₹${(rupees / 10000000).toFixed(2).replace(/\.00$/, "")} Cr`;
    } else {
      formatted = `₹${(rupees / 100000).toFixed(2).replace(/\.00$/, "")} L`;
    }
  } else if (absPaise % 100 === 0) {
    formatted = inrWholeFormatter.format(rupees);
  } else {
    formatted = inrDecimalFormatter.format(rupees);
  }

  if (isNegative) return `-${formatted}`;
  if (options?.showPlus && absPaise > 0) return `+${formatted}`;
  return formatted;
}

/**
 * Converts a rupee number or numeric string into integer paise.
 */
export function toPaise(rupeesInput: string | number): number {
  const num = typeof rupeesInput === "string" ? Number(rupeesInput) : rupeesInput;
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

/**
 * Parses YYYY-MM into UTC month bounds and navigation keys.
 */
export function getMonthInfo(monthKey?: string | null) {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;

  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
    const [y, m] = monthKey.split("-").map(Number);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12) {
      year = y;
      month = m;
    }
  }

  const key = `${year}-${String(month).padStart(2, "0")}`;
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));

  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  const nextDate = new Date(Date.UTC(year, month, 1));

  const prevKey = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;
  const nextKey = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}`;

  const label = start.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return { key, label, start, end, prevKey, nextKey };
}

/**
 * Normalizes a YYYY-MM-DD input string into UTC midnight Date.
 */
export function parseDateInput(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

export function formatDateShort(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function toDateInputValue(isoOrDate?: string | Date): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (!isoOrDate) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return date.toISOString().slice(0, 10);
}
