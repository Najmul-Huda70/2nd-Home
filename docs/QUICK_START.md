# Quick Start Guide — 2nd Home

Follow these steps to run **2nd Home** locally for development or testing.

---

## Prerequisites

- **Node.js** `v22+` (tested with Node `v24`)
- **PostgreSQL** database (e.g., [Neon](https://neon.tech/))
- **SMTP credentials** (e.g., Gmail App Password for Nodemailer email OTP)

---

## 1. Clone & Install

```bash
git clone https://github.com/Najmul-Huda70/2nd-Home.git
cd 2nd-Home

cd backend && npm install
cd ../frontend && npm install
```

---

## 2. Configure Environment Variables

### `backend/.env`

```env
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
JWT_SECRET="your_jwt_secret"
PORT=5000
CORS_ORIGIN="http://localhost:3000"

# Nodemailer SMTP (for 6-digit email OTP verification)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_app_password"
SMTP_FROM="2nd Home <your_email@gmail.com>"
```

### `frontend/.env.local`

```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:5000"
```

---

## 3. Migrate, Seed & Start

```bash
# 1. From /backend — apply migrations & generate Prisma client
cd backend
npx prisma migrate deploy
npx prisma generate

# 2. Seed demo mess, users, and 3 accounting cycles
npm run prisma:seed

# 3. Start backend dev server (http://localhost:5000)
npm run dev
```

In a new terminal:

```bash
# 4. Start frontend dev server (http://localhost:3000)
cd frontend
npm run dev
```

Open **`http://localhost:3000`**.

---

## 4. Demo Accounts (Strictly Read-Only)

Use the **Demo Manager** or **Demo Member** buttons on the Landing, Login, or Register page:

| Role | Email | Password |
|---|---|---|
| Manager (Read-Only) | `manager@2ndhome.demo` | `Demo@Manager123` |
| Member (Read-Only) | `member@2ndhome.demo` | `Demo@Member123` |

---

## 5. Running Tests

```bash
# Backend unit tests (Vitest)
cd backend && npm test

# Frontend E2E tests (Playwright)
cd frontend && npm run test:e2e
```

---

## 6. Accounting Formulas

```text
Meal Rate            = Bazaar Total / Total Meal Points
Shared Fixed Charges = (Rent + Utility + Salary + Other) / Approved Member Count
User Cost            = (User Points × Meal Rate) + Shared Fixed Charges
User Balance         = Opening Balance + User Deposit − User Cost
```

---

## 7. Project Structure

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
