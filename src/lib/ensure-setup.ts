import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const DEFAULT_CATEGORIES = [
  // Expenses
  { name: "Groceries", type: "EXPENSE", icon: "shopping-basket", color: "#15803d" },
  { name: "Food & Dining", type: "EXPENSE", icon: "utensils", color: "#ea580c" },
  { name: "Travel & Fuel", type: "EXPENSE", icon: "car", color: "#0284c7" },
  { name: "Bills & Recharge", type: "EXPENSE", icon: "zap", color: "#ca8a04" },
  { name: "Rent / EMI", type: "EXPENSE", icon: "home", color: "#7c3aed" },
  { name: "Medical", type: "EXPENSE", icon: "heart-pulse", color: "#e11d48" },
  { name: "Shopping", type: "EXPENSE", icon: "shopping-bag", color: "#db2777" },
  { name: "Family & Gifts", type: "EXPENSE", icon: "gift", color: "#0f766e" },
  { name: "Other Expense", type: "EXPENSE", icon: "receipt", color: "#64748b" },
  // Income
  { name: "Salary", type: "INCOME", icon: "briefcase", color: "#0f766e" },
  { name: "Business / Freelance", type: "INCOME", icon: "laptop", color: "#0369a1" },
  { name: "Rental / Interest", type: "INCOME", icon: "landmark", color: "#4338ca" },
  { name: "Cashback / Gift", type: "INCOME", icon: "sparkles", color: "#15803d" },
  { name: "Other Income", type: "INCOME", icon: "wallet", color: "#64748b" },
] as const;

let initPromise: Promise<void> | null = null;

/**
 * Idempotently guarantees default categories and FamilySettings exist.
 */
export async function ensureDefaultSetup(): Promise<void> {
  if (!initPromise) {
    initPromise = runSetup().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function runSetup() {
  const [catCount, settings] = await Promise.all([
    prisma.category.count({ where: { isDefault: true } }),
    prisma.familySettings.findUnique({ where: { id: 1 } }),
  ]);

  if (catCount === 0) {
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((c) => ({
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
        isDefault: true,
        userId: null,
      })),
    });
  }

  if (!settings) {
    const defaultVaultPassword = process.env.DEFAULT_VAULT_PASSWORD || "vault1234";
    const vaultPasswordHash = await bcrypt.hash(defaultVaultPassword, 10);
    await prisma.familySettings.create({
      data: {
        id: 1,
        familyName: "Family Ledger",
        vaultPasswordHash,
      },
    });
  }
}
