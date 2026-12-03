# 2nd Home — Digital Mess Ledger

> A full-stack, multi-tenant mess management platform built for bachelor messes and student hostels—replacing messy paper notebooks with transparent cycle-based accounting.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?logo=postgresql&logoColor=white)](https://neon.tech/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-2nd--home.najmul70.me-000000?logo=vercel&logoColor=white)](https://2nd-home.najmul70.me)
[![Portfolio](https://img.shields.io/badge/Developer-najmul.me-2b6e62)](https://najmul.me)

<img width="1324" height="732" alt="image" src="https://github.com/user-attachments/assets/c5555255-cb28-4b3a-8cb0-aeb7c4d84fd5" />


---

## At a Glance

**2nd Home** automates daily meal points, bazaar expenses, fixed shared bills, and member deposits inside isolated mess workspaces. Managers run accounting in **tenure cycles (`MessCycle`)**, close cycles with automatic balance carry-forward, and export clean **A4 Print / PDF statements**.

---

## Demo Walkthrough

Watch how **2nd Home** works for both roles (demo accounts are strictly read-only):

- **Demo Manager Walkthrough:** [Watch `demo-manager.mp4`](./docs/media/demo-manager.mp4) — overview, meal matrix, expenses, deposits, cycle archive, and A4 PDF statements.
- **Demo Member Walkthrough:** [Watch `demo-member.mp4`](./docs/media/demo-member.mp4) — personal ledger, balance tracking, and cycle history.


<video src="https://github.com/user-attachments/assets/11170e86-f2e4-4be2-90e6-02bf2648cec9" controls width="100%"></video>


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

## What I Learned

Building **2nd Home** end-to-end taught me how to design and ship a production-style full-stack application:

- **Monorepo Type Safety:** Sharing strict TypeScript contracts between Express and Next.js via `@2nd-home/shared` to eliminate API drift.
- **Multi-Tenant Data Modeling & Accounting Cycles:** Designing isolated mess workspaces in PostgreSQL/Prisma, handling Manager handovers, and persisting cycle snapshots (`balancesJson`) for accurate carry-forward math.
- **Defense-in-Depth Auth & Read-Only Guards:** Combining Next.js edge proxy middleware, JWT role/status claims, Zod schema validation, rate limiting, and API-level demo mutation blocking (`403` + global UI toast).
- **Transactional Workflows:** Using Prisma `$transaction` with Nodemailer for atomic 6-digit email OTP verification and cycle closure.
- **Data-Heavy UI & Print Engineering:** Building editable matrix tables with TanStack Table, optimistic/cached queries with TanStack Query, trend charts with Recharts, and multi-page A4 print stylesheets (`@media print`).
- **Core Web Vitals, Accessibility & Automated Testing:** Self-hosting fonts with `next/font/google` (LCP/CLS), dynamic code splitting, `React.memo`/`useMemo`, skip-links & ARIA landmarks (a11y), plus unit testing with Vitest and E2E testing with Playwright.

---

## Quick Start & Local Setup

Want to run **2nd Home** locally, configure `.env` / SMTP, or run the Vitest & Playwright test suites? See the step-by-step **[Quick Start Guide](./docs/QUICK_START.md)**.

---

## Author

**Najmul Huda** — [najmul.me](https://najmul.me) · [GitHub](https://github.com/Najmul-Huda70)
