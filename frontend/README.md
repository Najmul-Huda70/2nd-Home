# 2nd Home — Frontend

Next.js 16 (App Router) + React 19 + Tailwind CSS frontend for the **2nd Home**
mess management system.

## Setup

```bash
pnpm install
cp .env.example .env.local     # set API_URL to your Express server
pnpm dev                       # http://localhost:3000
```

Run the backend (`../backend`) first — the frontend proxies every `/api/*`
call to it.

## How the proxy + route guard work (`src/middleware.ts`)

- Any request to `/api/*` is rewritten server-side to `API_URL`, so the
  browser only ever talks to the same Next.js origin. The Express server's
  real address never appears in client network requests, and CORS never has
  to be opened to the public internet.
- Any request to `/dashboard/*` is checked for a `2nd_home_token` cookie. No
  cookie, an expired token, or a `PENDING`/`REJECTED` account status → redirect
  to `/login` with a short explanatory notice. `/dashboard/members` is further
  restricted to `role: "MANAGER"`.
- This is a UX-layer guard only. The real authorization boundary is the
  Express `authenticate` / `requireRole` middleware, which re-verifies the
  JWT signature and re-checks account status on every API call.

## Pages

| Route | Access | Purpose |
|---|---|---|
| `/login` | Public | Login form + Demo Manager / Demo Member buttons |
| `/register` | Public | Name/email/password signup (no phone number) |
| `/dashboard` | Approved | Meal-rate ledger strip, your balance, every member's balance |
| `/dashboard/meals` | Approved | Manager logs breakfast/lunch/dinner counts; everyone reads |
| `/dashboard/expenses` | Approved | Manager logs bazaar/rent/utility/salary; everyone reads |
| `/dashboard/deposits` | Approved | Manager logs member deposits; everyone reads |
| `/dashboard/members` | Manager only | Approve/reject join requests, transfer the Manager role |

## Design system

The visual language is a "mess ledger book" — warm ledger paper (`#F4EFE1`),
a spice-market gold accent (`#D99A2B`) for the primary actions, a kitchen-tile
teal (`#2B6E62`) for positive/secondary states, and a brick red (`#B0402F`)
reserved for amounts due or destructive actions. `Fraunces` carries headings,
`Work Sans` carries body copy, and `JetBrains Mono` renders every ledger
figure with tabular numerals. The `.ledger-card` utility in `globals.css` is
the signature element — a faint ruled-paper background with a red margin
line, echoing the physical mess notebook this product replaces.

## Deployment (Vercel)

- **Live URL:** `https://2nd-home.najmul70.me`
- **Root Directory:** `frontend`
- **Environment Variables:**
  - `API_URL=https://api-2ndhome.najmul70.me`
- **Custom Domain:** Add `2nd-home.najmul70.me` in Vercel **Settings → Domains** and configure a `CNAME` record for `2nd-home` pointing to Vercel's DNS target.
