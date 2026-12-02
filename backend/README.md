# 2nd Home — Backend API

Express + TypeScript + Prisma backend for the **2nd Home** mess management system.

## Setup

```bash
pnpm install
cp .env.example .env      # then edit DATABASE_URL / JWT_SECRET
pnpm prisma:generate
pnpm prisma:migrate       # creates tables from prisma/schema.prisma
pnpm prisma:seed          # creates Demo Manager & Demo Member accounts
pnpm dev                  # starts on http://localhost:5000
```

## Auth model

- First user ever registered is auto-approved as **MANAGER**.
- Everyone after that registers as **MEMBER** with `status: PENDING` and must
  be approved by the Manager before they can log in.
- JWT payload: `{ userId, role, status }`. The `authenticate` middleware
  rejects anything but `status: APPROVED`.
- `requireRole("MANAGER")` gates every write endpoint (meals, expenses,
  deposits, approvals, role handover) per the PRD's read-only Member rule.

## API summary (all under `/api`)

| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/auth/register` | Public | first user becomes Manager automatically |
| POST | `/auth/login` | Public | returns JWT |
| POST | `/auth/demo-login` | Public | `{ role: "MANAGER" \| "MEMBER" }`, uses seeded demo accounts |
| GET | `/users` | Approved | member roster |
| GET | `/users/pending` | Manager | pending join requests |
| PATCH | `/users/pending/:id` | Manager | `{ decision: "APPROVED" \| "REJECTED" }` |
| POST | `/users/handover` | Manager | `{ newManagerId }` |
| GET | `/meals?month=YYYY-MM` | Approved | own meals (Manager can pass `?userId=`) |
| GET | `/meals/all?month=YYYY-MM` | Manager | full mess meal log |
| POST | `/meals` | Manager | `{ userId, date, breakfast, lunch, dinner }` |
| GET | `/expenses?month=YYYY-MM` | Approved | bazaar/rent/utility/salary log |
| POST | `/expenses` | Manager | `{ type, amount, date, description }` |
| DELETE | `/expenses/:id` | Manager | |
| GET | `/deposits` | Approved | own deposits (Manager can pass `?userId=`) |
| GET | `/deposits/all` | Manager | every member's deposits |
| POST | `/deposits` | Manager | `{ userId, amount, date, note }` |
| GET | `/summary?month=YYYY-MM` | Approved | mess-wide meal rate + every member's cost/balance |
| GET | `/summary/my-balance?month=YYYY-MM` | Approved | own balance (Manager can pass `?userId=`) |

## Calculation logic (`src/services/calculation.service.ts`)

```
Meal Rate      = Total BAZAAR Expense / Total Mess Meals
Shared Charge  = (Rent + Utility + Salary + Other) / Approved Member Count
User Cost      = (User Meals * Meal Rate) + Shared Charge
User Balance   = User Deposit - User Cost
```

This is consumed by the frontend's `/dashboard` summary views for both roles.

## Deployment (Render + Neon)

- **Live API URL:** `https://api-2ndhome.najmul70.me`
- **Health Check:** `GET /health`
- **Database:** Neon PostgreSQL
- **Root Directory:** `backend`
- **Build Command:**
  ```bash
  npm install --include=dev && npx prisma migrate deploy && npm run build
  ```
  *(Note: `--include=dev` ensures TypeScript and `@types/*` packages install when `NODE_ENV=production` is set.)*
- **Start Command:** `npm start`
- **Environment Variables:**
  - `NODE_ENV=production`
  - `DATABASE_URL` — Neon PostgreSQL connection string
  - `JWT_SECRET` — random secret key
  - `JWT_EXPIRES_IN=7d`
  - `CORS_ORIGIN=https://2nd-home.najmul70.me`
