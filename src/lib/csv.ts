import type { TransactionItem } from "@/components/transaction-row";
import { PAYMENT_MODES } from "./validation";

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function downloadTransactionsCsv(
  filename: string,
  transactions: TransactionItem[],
  includeMember = false
) {
  const headers = [
    "Date",
    ...(includeMember ? ["Member"] : []),
    "Type",
    "Category",
    "Amount (INR)",
    "Payment Mode",
    "Note",
  ];

  const rows = transactions.map((tx) => {
    const modeLabel =
      PAYMENT_MODES.find((m) => m.value === tx.paymentMode)?.label ||
      tx.paymentMode;
    const base = [
      tx.date.slice(0, 10),
      ...(includeMember ? [tx.user?.name || ""] : []),
      tx.type === "INCOME" ? "Income" : "Expense",
      tx.category.name,
      (tx.amountPaise / 100).toFixed(2),
      modeLabel,
      tx.note || "",
    ];
    return base.map((cell) => escapeCsvCell(String(cell))).join(",");
  });

  // UTF-8 BOM ensures Excel opens ₹ and Unicode cleanly
  const csv = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
