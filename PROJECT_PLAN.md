# Family Money Tracker — Project Plan & Architecture

> **Goal:** A fast, mobile-first family income & expense tracker in **Indian Rupees (`₹`)** with private personal accounts and a separate **password-protected Family Space** to view combined household finances.  
> **Design Philosophy:** Clean, crisp, functional fintech UI — no bloated AI gimmicks, no clutter, built for 5-second mobile entries.

---

## 1. Core Privacy & Access Model

| Mode | Who can access | What they see |
| :--- | :--- | :--- |
| **Personal Mode** (Default) | Any logged-in family member | **Only their own** income, expenses, balance, and categories. Backend enforces `userId` scoping on every query. |
| **Family Space (Vault)** | Anyone who enters the **Family Space Password** | Combined household totals, member-by-member spending/income breakdown, category analytics, and searchable combined ledger. |

### Security Rules
- **Invite-Only Registration:** Sign-up requires a `FAMILY_INVITE_CODE` (stored in environment variables / settings) so strangers cannot register on the hosted URL.
- **Session Auth:** Signed `httpOnly`, `SameSite=Lax` cookie storing the authenticated user session.
- **Server-Verified Vault:** The Family Space password is hashed (`bcryptjs`) in the database. Unlocking sets a separate short-lived `httpOnly` vault cookie (e.g., 20 minutes) and can be locked manually with one tap.

---

## 2. Tech Stack & Free Hosting

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router + TypeScript)** | Single full-stack codebase (React UI + API routes), great mobile performance, native Vercel deployment. |
| **UI & Styling** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Accessible, crisp, customizable components with zero bloat. |
| **Database** | **PostgreSQL (Neon or Supabase Free Tier)** | Persistent cloud DB, reliable relational model, no Render-style sleeping cold starts. |
| **ORM** | **Prisma ORM** | Type-safe queries, clean migrations, easy seeding for default Indian categories. |
| **Validation** | **Zod** | Shared input validation on forms and API endpoints. |
| **Hosting** | **Vercel (Hobby / Free Tier)** | Zero-config HTTPS hosting, fast edge network for phones. |
| **Mobile App Feel** | **PWA (`manifest.json` + icons)** | Family members can "Add to Home Screen" on Android/iOS. |

---

## 3. Currency & Indian Formatting Standards

- **Currency:** Indian Rupee (`₹` / INR).
- **Formatting:** Always use `en-IN` locale (`₹1,25,000` lakhs/crores grouping).
- **Precision:** Store amounts as integer **paise** (`amountPaise`) or `Decimal(12, 2)` in PostgreSQL to avoid floating-point rounding bugs (e.g. `₹199.50` → `19950` paise).

---

## 4. Database Schema (Planned)

### `User`
- `id` (UUID, PK)
- `name` (Display name, e.g., "Dad", "Mom", "Jaswanth")
- `username` (Unique, lowercase, easy to type on phone)
- `passwordHash` (String)
- `role` (`ADMIN` | `MEMBER`)
- `avatarColor` (String, for quick visual tags in Family Space)
- `createdAt` (DateTime)

### `Category`
- `id` (UUID, PK)
- `name` (e.g., `Groceries`, `Food & Dining`, `Travel & Fuel`, `Bills & Recharge`, `Rent / EMI`, `Medical`, `Shopping`, `Salary`, `Freelance`, `Other`)
- `type` (`INCOME` | `EXPENSE`)
- `icon` (Lucide icon key)
- `color` (Hex/Tailwind token)
- `isDefault` (Boolean)
- `userId` (Nullable FK → `User` for member-created custom categories)

### `Transaction`
- `id` (UUID, PK)
- `userId` (FK → `User`)
- `type` (`INCOME` | `EXPENSE`)
- `amountPaise` (BigInt / Int)
- `categoryId` (FK → `Category`)
- `paymentMode` (`UPI` | `CASH` | `CARD` | `BANK_TRANSFER`)
- `note` (Optional short text, e.g., `"D-Mart veggies"`)
- `date` (DateTime — defaults to today)
- `createdAt`, `updatedAt` (DateTime)

### `FamilySettings`
- `id` (Int, singleton row `1`)
- `familyName` (String, e.g., `"Home Tracker"`)
- `vaultPasswordHash` (String)
- `updatedAt` (DateTime)

---

## 5. UX & Screen Blueprint (Mobile-First)

### Navigation (Mobile Bottom Bar + Desktop Sidebar)
1. **Home (`/`)** — Personal month overview:
   - Month switcher (`< Nov 2026 >`)
   - 3 clean metric cards: **Income**, **Expense**, **Net Balance**
   - Top spending categories progress bars
   - Recent 5–10 transactions with instant edit/delete
2. **+ Add (Floating / Center Action Sheet)** — Fast entry modal:
   - `Expense` / `Income` segmented toggle
   - Large numeric input (`inputMode="decimal"`) with `₹` prefix
   - 1-tap Category chips + Payment mode pills (`UPI`, `Cash`, `Card`, `Bank`)
   - Date (defaults to Today) + optional Note
3. **History (`/history`)** — Full personal ledger:
   - Search by note, filter by Month, Type, Category, and Payment Mode
   - Tap any row to Edit or Delete
4. **Family Space (`/family`)** — Vault-protected household view:
   - **Locked state:** Clean PIN/password prompt to unlock Family Space
   - **Unlocked state:**
     - Combined Family Income, Expenses & Savings
     - Member breakdown cards (e.g., who spent/earned how much this month)
     - Combined category breakdown
     - Combined transaction feed (filterable by **Member**, Category, Type, Month)
     - **Lock Now** button in header
5. **Settings (`/settings`)** — Profile, Change Password, Manage Custom Categories, and (for Admin) Change Family Space Password.

---

## 6. API Routes Plan

- **Auth:**
  - `POST /api/auth/register` — Validate `FAMILY_INVITE_CODE`, create user, set session cookie
  - `POST /api/auth/login` — Verify credentials, set session cookie
  - `POST /api/auth/logout` — Clear session + vault cookies
  - `GET /api/auth/me` — Current user profile + vault unlock status
- **Transactions (Strictly scoped to `session.userId`):**
  - `GET /api/transactions` — List personal transactions (filters: `month`, `type`, `categoryId`, `paymentMode`, `q`)
  - `POST /api/transactions` — Create transaction
  - `PATCH /api/transactions/[id]` — Update own transaction
  - `DELETE /api/transactions/[id]` — Delete own transaction
- **Categories:**
  - `GET /api/categories` — Default + user's custom categories
  - `POST /api/categories` — Add custom category
- **Family Space (Requires valid `vault` cookie):**
  - `POST /api/family/unlock` — Verify `vaultPasswordHash`, set short-lived `vault` cookie
  - `POST /api/family/lock` — Clear `vault` cookie
  - `GET /api/family/overview` — Combined totals, member breakdown, category breakdown, and filtered family transactions
  - `PATCH /api/family/settings` — Update Family Space password (requires Admin + current vault password)

---

## 7. Build Roadmap & Progress Tracker

### Phase 1: Project Foundation & Database
- [x] Initialize Next.js (App Router, TypeScript, Tailwind CSS) in `Tracker/`
- [x] Set up base UI primitives (`Card`, `Button`, `Input`, `Badge`) & mobile-first layout shell (bottom nav + desktop sidebar)
- [x] Configure Prisma ORM + SQLite (local dev) / PostgreSQL-ready schema (`User`, `Category`, `Transaction`, `FamilySettings`)
- [x] Create seed script (`prisma/seed.mjs`) & idempotent setup for default Indian categories and initial Family Space password
- [x] Add INR formatting & paise conversion helpers (`formatINR`, `toPaise`)

### Phase 2: Authentication & Security
- [x] Implement password hashing (`bcryptjs`) and signed `httpOnly` cookie session utility (`src/lib/auth.ts`)
- [x] Build `/login` and `/register` (with `FAMILY_INVITE_CODE` check)
- [x] Add server session guard (`ProtectedSession`) redirecting unauthenticated requests to `/login`

### Phase 3: Personal Money Tracker (MVP)
- [x] Build `GET/POST/PATCH/DELETE` `/api/transactions` with Zod validation & strict `userId` checks
- [x] Build Quick-Add Income/Expense Bottom Sheet / Modal (`src/components/transaction-sheet.tsx`)
- [x] Build Personal Dashboard (`/`) with month switcher, summary cards, and category bars
- [x] Build History (`/history`) with search, filters, edit, and delete confirmation

### Phase 4: Password-Protected Family Space
- [x] Build `/api/family/unlock`, `/api/family/lock`, and `/api/family/overview`
- [x] Build Family Space Lock screen (`/family`)
- [x] Build Unlocked Family Dashboard (combined totals, member breakdown, member filter, Lock button)

### Phase 5: Polish, PWA & Free Deployment
- [x] Add Settings page (change password, custom categories, monthly spending limit, Admin member list & password reset, Family Vault settings)
- [x] Add CSV/Excel export on History & Family Space (`src/lib/csv.ts`) and 1-tap Repeat entry
- [x] Configure PWA `src/app/manifest.ts` + PNG app icons (`src/app/icon.tsx`, `src/app/apple-icon.tsx`)
- [x] Verify `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass cleanly
- [x] Switch `prisma/schema.prisma` provider to `"postgresql"` (`url` pooled + `directUrl` unpooled) and wire Neon PostgreSQL (`damp-fog-63519399`, `production` branch)
- [x] Deploy to **Vercel (Free)** with Neon env vars (`https://family-ledger-blond-five.vercel.app`)

---

## 8. Free Live Deployment Checklist (Vercel + Neon PostgreSQL)

1. Create a free PostgreSQL database at **neon.tech** (or **supabase.com**) and copy the `DATABASE_URL` connection string.
2. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
3. Push the schema to Postgres:
   ```powershell
   $env:DATABASE_URL="<your-neon-url>"; npx prisma db push; node prisma/seed.mjs
   ```
4. Deploy to **Vercel (Free)** (`npx vercel --prod` or import GitHub repo in Vercel Dashboard) with these Environment Variables:
   - `DATABASE_URL` = your Neon/Supabase PostgreSQL URL
   - `AUTH_SECRET` = a random 32+ character string
   - `FAMILY_INVITE_CODE` = your private family invite code
   - `DEFAULT_VAULT_PASSWORD` = your initial Family Space password (optional after seeding)

