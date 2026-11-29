# Family Ledger — Money Tracker

A fast, mobile-first **Indian Rupee (`₹`)** family income and expense tracker built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Prisma ORM**, and **Neon PostgreSQL**, hosted on **Vercel**.

## Key Features
- **Private Personal Tracking:** Each family member logs in with their own account and only sees their own income, expenses, balance, and categories.
- **Password-Protected Family Space Vault:** A separate server-verified vault password unlocks the combined household dashboard, member breakdown, and filterable combined ledger.
- **5-Second Mobile Entry:** `+₹100 / +₹500 / +₹1,000 / +₹2,000` quick chips, category icon grid, `UPI / Cash / Card / Bank` modes, custom calendar picker, and 1-tap **Repeat today**.
- **6-Month Cashflow Trends & Monthly Bills:** Interactive 6-month Income vs Expense chart with month-over-month comparison + 1-tap Monthly Recurring Bills checklist.
- **Monthly Budget & CSV Export:** Personal monthly spending cap progress bar and UTF-8 Excel-ready `.csv` exports.
- **Offline-First PWA:** Installable on Android/iOS home screens with Service Worker caching and automatic background sync when internet reconnects.

## Local Setup

1. Copy `.env.example` to `.env` and configure:
   - `DATABASE_URL` (Neon pooled connection string)
   - `DATABASE_URL_UNPOOLED` (Neon direct connection string)
   - `AUTH_SECRET`
   - `FAMILY_INVITE_CODE`
   - `DEFAULT_VAULT_PASSWORD`
2. Push schema & seed default Indian categories:
   ```bash
   npx prisma db push
   node prisma/seed.mjs
   npm run dev
   ```
