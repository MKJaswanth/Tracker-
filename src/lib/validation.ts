import { z } from "zod";

export const TRANSACTION_TYPES = ["EXPENSE", "INCOME"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const PAYMENT_MODES = [
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank" },
] as const;

export type PaymentMode = (typeof PAYMENT_MODES)[number]["value"];

export const AVATAR_COLORS = [
  "#0f766e",
  "#0369a1",
  "#b45309",
  "#be123c",
  "#4338ca",
  "#15803d",
] as const;

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(40),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .max(24)
    .regex(/^[a-z0-9_]+$/, "Only lowercase letters, numbers, and underscores"),
  password: z.string().min(4, "Password/PIN must be at least 4 characters").max(72),
  inviteCode: z.string().trim().min(1, "Family invite code is required"),
});

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(false),
});

export const transactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amountRupees: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(20000000, "Amount exceeds ₹2 Crore limit"),
  categoryId: z.string().min(1, "Please select a category"),
  paymentMode: z.enum(["UPI", "CASH", "CARD", "BANK_TRANSFER"]).default("UPI"),
  note: z.string().trim().max(120, "Note must be under 120 characters").optional().default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name too short").max(28),
  type: z.enum(TRANSACTION_TYPES),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0f766e"),
  icon: z.string().trim().min(1).max(24).default("tag"),
});

export const vaultUnlockSchema = z.object({
  password: z.string().min(1, "Family Space password is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(4, "New password must be at least 4 characters").max(72),
});

export const changeVaultPasswordSchema = z.object({
  currentVaultPassword: z.string().min(1, "Current Family Space password is required"),
  newVaultPassword: z.string().min(4, "New password must be at least 4 characters").max(72),
  familyName: z.string().trim().min(2).max(40).optional(),
});

export const budgetSchema = z.object({
  budgetRupees: z.coerce
    .number()
    .min(0, "Budget cannot be negative")
    .max(20000000, "Budget exceeds ₹2 Crore limit")
    .nullable(),
});

export const adminResetPasswordSchema = z.object({
  newPassword: z.string().min(4, "New password must be at least 4 characters").max(72),
});

export const recurringSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(40),
  type: z.enum(TRANSACTION_TYPES),
  amountRupees: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(20000000, "Amount exceeds ₹2 Crore limit"),
  categoryId: z.string().min(1, "Please select a category"),
  paymentMode: z.enum(["UPI", "CASH", "CARD", "BANK_TRANSFER"]).default("UPI"),
  dayOfMonth: z.coerce.number().int().min(1).max(31).default(1),
});
