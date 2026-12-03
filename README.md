# 2nd Home — Digital Mess Ledger

> A full-stack, multi-tenant mess management platform built for bachelor messes and student hostels—replacing messy paper notebooks with transparent cycle-based accounting.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?logo=postgresql&logoColor=white)](https://neon.tech/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-2nd--home--2026.vercel.app-000000?logo=vercel&logoColor=white)](https://2nd-home-2026.vercel.app/)
[![Portfolio](https://img.shields.io/badge/Developer-najmul.me-2b6e62)](https://najmul.me)
[![Repo](https://img.shields.io/badge/GitHub-Najmul--Huda70%2F2nd--Home-181717?logo=github&logoColor=white)](https://github.com/Najmul-Huda70/2nd-Home)

<img width="1327" height="696" alt="2nd Home Dashboard Preview" src="https://github.com/user-attachments/assets/75a4312c-d341-41a7-83aa-37cd8218069c" />

---

## At a Glance

**2nd Home** automates daily meal points, bazaar expenses, fixed shared bills, and member deposits inside isolated mess workspaces. Managers run accounting in **tenure cycles (`MessCycle`)**, close cycles with automatic balance carry-forward, and export clean **A4 Print / PDF statements**.

---

## Key Features

- **Multi-Tenant Workspaces:** Create a mess or join via invite code (`DEMO-2NDHOME`), with Manager approval gating (`PENDING → APPROVED / REJECTED / REMOVED`).
- **Manager-Tenure Cycles & Carry-Forward:** Close the active cycle at any time—closing balances automatically carry forward as the next cycle's opening balances.
- **Points-Based Meal Matrix:** Editable date × member meal point grid powered by TanStack Table, plus mobile-friendly history cards.
- **Bazaar vs. Fixed Expense Tracking:** Separates daily `BAZAAR` (feeds meal rate) from fixed charges (`RENT`, `UTILITY`, `SALARY`, `OTHER` split evenly).
- **Column-Wise Deposit Matrix:** Track multiple deposit rounds (`Cash 1`, `Cash 2`, etc.) alongside carried-forward opening balances.
- **A4 Print / PDF Settlement Statements:** Print or save clean black-and-white PDFs for both the active cycle (Overview) and any archived cycle (Past Cycles)—including **Every Member's Balance**, **Daily Meal Points**, **Expenses**, and **Deposits**.
- **Cycle-Wise Meal Rate Trend:** Interactive Recharts area chart comparing meal rates and costs across cycles.
- **Email OTP Verification:** Transactional 6-digit email verification powered by Nodemailer & Prisma `$transaction`.
- **Strictly Read-Only Demo Accounts:** One-click **Demo Manager** and **Demo Member** access enforced at both the API middleware (`403`) and UI toast notification levels.
- **Billing & Super Admin:** Free (up to 8 members) and Pro plans with bKash/Nagad payment requests and a platform-wide Super Admin dashboard.

---

## Accounting Formulas

```text
Meal Rate            = Bazaar Total / Total Meal Points
Shared Fixed Charges = (Rent + Utility + Salary + Other) / Approved Member Count
User Cost            = (User Points × Meal Rate) + Shared Fixed Charges
User Balance         = Opening Balance + User Deposit − User Cost
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | `frontend/`, `backend/`, `shared/` (`@2nd-home/shared`) |
| Frontend | Next.js `16.3` (App Router), React `19`, TypeScript, Tailwind CSS `v4` |
| State & Data UI | TanStack Query `v5`, TanStack Table `v8`, Radix UI, Recharts `v3`, Lucide Icons |
| Edge Proxy | Next.js Middleware (`middleware.ts`) for route protection & API proxying |
| Backend | Node.js, Express `5`, TypeScript, Zod `v4` validation, Rate Limiting |
| Database & ORM | PostgreSQL (Neon) + Prisma ORM `v7` (`@prisma/adapter-pg`) |
| Auth & Email | JWT (`jsonwebtoken`), `bcrypt`, Nodemailer (HTML OTP emails) |
| Testing | Vitest (Backend unit tests) & Playwright (Frontend E2E tests) |

---

## Project Structure

```text
2nd-Home/
├── shared/                   # Shared TypeScript interfaces (@2nd-home/shared)
├── backend/
│   ├── prisma/               # Prisma schema, migrations, and dynamic seed.ts
│   └── src/
│       ├── controllers/      # Express request handlers
│       ├── middleware/       # JWT auth, demo read-only guard, Zod validate, rateLimit
│       ├── routes/           # REST API routes
│       ├── schemas/          # Zod request schemas
│       ├── services/         # Calculation engine, cycle management, email OTP, tests
│       └── utils/            # JWT, password hashing, ApiError
└── frontend/
    ├── e2e/                  # Playwright end-to-end tests
    └── src/
        ├── app/              # Landing, Login, Register (OTP), and Dashboard routes
        ├── components/       # CycleStatementView (Print/PDF), Matrices, Charts, Sidebar
        └── lib/              # API client, cycle records helpers, hooks
```

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/Najmul-Huda70/2nd-Home.git
cd 2nd-Home

cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment Variables

**`backend/.env`**
```env
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
JWT_SECRET="your_jwt_secret"
PORT=5000
CORS_ORIGIN="http://localhost:3000"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_app_password"
SMTP_FROM="2nd Home <your_email@gmail.com>"
```

**`frontend/.env.local`**
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:5000"
```

### 3. Migrate, Seed & Run

```bash
# From /backend
npx prisma migrate deploy
npm run prisma:seed
npm run dev

# From /frontend (in a new terminal)
npm run dev
```

Open `http://localhost:3000`.

### 4. Demo Accounts (Read-Only)

Use the **Demo Manager** or **Demo Member** buttons on the Landing, Login, or Register page:

| Role | Email | Password |
|---|---|---|
| Manager (Read-Only) | `manager@2ndhome.demo` | `Demo@Manager123` |
| Member (Read-Only) | `member@2ndhome.demo` | `Demo@Member123` |

---

## Testing

```bash
# Backend unit tests (Vitest)
cd backend && npm test

# Frontend E2E tests (Playwright)
cd frontend && npm run test:e2e
```

---

## What I Learned

Building **2nd Home** end-to-end taught me how to design and ship a production-style full-stack application:

- **Monorepo Type Safety:** Sharing strict TypeScript contracts between Express and Next.js via `@2nd-home/shared` to eliminate API drift.
- **Multi-Tenant Data Modeling & Accounting Cycles:** Designing isolated mess workspaces in PostgreSQL/Prisma, handling Manager handovers, and persisting cycle snapshots (`balancesJson`) for accurate carry-forward math.
- **Defense-in-Depth Auth & Read-Only Guards:** Combining Next.js edge proxy middleware, JWT role/status claims, Zod schema validation, rate limiting, and API-level demo mutation blocking (`403` + global UI toast).
- **Transactional Workflows:** Using Prisma `$transaction` with Nodemailer for atomic 6-digit email OTP verification and cycle closure.
- **Data-Heavy UI & Print Engineering:** Building editable matrix tables with TanStack Table, optimistic/cached queries with TanStack Query, trend charts with Recharts, and multi-page A4 print stylesheets (`@media print`).
- **Core Web Vitals, Accessibility & Automated Testing:** Self-hosting fonts with `next/font/google` (LCP/CLS), dynamic code splitting, `React.memo`/`useMemo`, skip-links & ARIA landmarks (a11y), plus unit testing with Vitest and E2E testing with Playwright.

---

## Author

**Najmul Huda** — [najmul.me](https://najmul.me) · [GitHub](https://github.com/Najmul-Huda70)
