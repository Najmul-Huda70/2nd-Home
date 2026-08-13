# 2nd Home — Mess Management System

> A modern, full-stack, automated mess management web application for bachelor occupants, students, and hostel boarders.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22%20LTS-green?logo=node.js)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.21-lightgrey?logo=express)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![pnpm](https://img.shields.io/badge/pnpm-9.x-F69220?logo=pnpm)](https://pnpm.io/)

<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/75a4312c-d341-43d8-ada8-6c30fa160213" />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-2nd--home--2026.vercel.app-000000?logo=vercel&logoColor=white)](https://2nd-home-2026.vercel.app/)
[![Repo](https://img.shields.io/badge/GitHub-Najmul--Huda70%2F2nd--Home-181717?logo=github&logoColor=white)](https://github.com/Najmul-Huda70/2nd-Home)
---

## Overview

**2nd Home** eliminates manual, paper-based mess record-keeping by providing transparent meal tracking, dynamic cost calculations, expense management, and a strict role-based access system. Built with **Next.js 16 Proxy Middleware** for secure, edge-level API request routing between the frontend and Express backend.

---

## Features

- **JWT Authentication** with an approval-gated signup flow (`PENDING → APPROVED/REJECTED`)
- **Edge Proxy Middleware** (`middleware.ts`) — validates tokens, guards `/dashboard/*` routes, and proxies API calls to hide the backend URL
- **Role-Based Access Control** — Manager (full write access) vs. Member (strict read-only)
- **Daily Meal Management** — Breakfast, Lunch, Dinner entries per member
- **Automated Financial Calculations** — meal rate, individual cost, and balance computed dynamically
- **Expense Tracking** — bazaar costs, house rent, chef salary, utility bills
- **Deposit Management** with transaction history
- **Manager Role Handover** to another approved member
- **Demo Credentials** — instant one-click login for Manager/Member roles

---

## User Roles & Access Matrix

| Capability | Manager | Member |
|---|:---:|:---:|
| Approve/reject join requests | ✅ | ❌ |
| Add/edit daily meals (all members) | ✅ | ❌ |
| Record deposits | ✅ | ❌ |
| Record bazaar/utility/rent expenses | ✅ | ❌ |
| Update meal rate | ✅ | ❌ |
| Transfer manager role | ✅ | ❌ |
| View personal meal count & balance | ✅ | ✅ |
| View mess expenses & bazaar list | ✅ | ✅ |
| View mess rules | ✅ | ✅ |

---

## Core Formulas

**Meal Rate**
```
Meal Rate = Total Mess Expense / Total Mess Meals
```

**Individual User Cost**
```
User Cost = (User Meals × Meal Rate) + Shared Fixed Charges
```

**User Balance**
```
User Balance = User Deposit − User Cost
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Package Manager | pnpm `^9.x` |
| Frontend Framework | Next.js `^16.x` (App Router, TypeScript `^5.x`) |
| Edge Middleware | Next.js Server Middleware (`middleware.ts`) |
| UI Library | React `^19.x` / React-DOM `^19.x` |
| Styling | Tailwind CSS `^3.4.x` / `^4.x` |
| Backend Runtime | Node.js `v22.x LTS` |
| Backend Framework | Express.js `^4.21.x` (via `tsx ^4.x`) |
| ORM | Prisma ORM `^5.22.x` |
| Database | PostgreSQL / MySQL |
| Auth & Security | `jsonwebtoken ^9.x`, `bcrypt ^5.1.x` |
| Utilities | `cors ^2.8.x`, `dotenv ^16.4.x` |
| API Architecture | RESTful API with CORS + Edge Proxying |

---

## Project Structure

```
2nd-home/
├── backend/
│   ├── src/
│   │   ├── controllers/      # Request handlers
│   │   ├── generated/        # Prisma generated client
│   │   ├── lib/              # Database connection instances
│   │   ├── routes/           # Express router files
│   │   ├── services/         # Core business logic & database queries
│   │   ├── utils/            # JWT & Helper utilities
│   │   ├── app.ts            # Express app configuration
│   │   └── server.ts         # Server bootstrap & entry point
│   ├── tsconfig.json
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── middleware.ts     # Edge Route Guard & Proxy Handler
    │   ├── app/               # Next.js App Router pages
    │   │   ├── login/         # Login page with Demo User buttons
    │   │   ├── register/      # Register page with Demo User buttons
    │   │   └── dashboard/     # Manager & Member Dashboard
    │   ├── components/        # Reusable UI components
    │   └── lib/                # Client API fetchers & utilities
    └── package.json
```

---

## Getting Started

### Prerequisites
- Node.js `v22.x LTS`
- pnpm `^9.x`
- PostgreSQL or MySQL instance

### 1. Clone the repository
```bash
git clone https://github.com/Najmul-Huda70/2nd-Home.git
cd 2nd-Home
```

### 2. Install dependencies
```bash
# Backend
cd backend
pnpm install

# Frontend
cd ../frontend
pnpm install
```

### 3. Configure environment variables

**backend/.env**
```env
DATABASE_URL="postgresql://user:password@localhost:5432/mess_db"
JWT_SECRET="your_jwt_secret"
PORT=5000
CORS_ORIGIN="http://localhost:3000"
```

**frontend/.env.local**
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:5000"
```

### 4. Run database migrations
```bash
cd backend
npx prisma migrate dev
```

### 5. Start the development servers
```bash
# Backend (from /backend)
pnpm dev

# Frontend (from /frontend, in a new terminal)
pnpm dev
```

The app will be available at `http://localhost:3000`.

---

## Demo Credentials

Use the **"Demo Manager"** or **"Demo Member"** buttons on the Login/Register page to instantly explore the app without signing up.

| Role | Email | Password |
|---|---|---|
| Manager | demo.manager@2ndhome.app | demo1234 |
| Member | demo.member@2ndhome.app | demo1234 |

---

## API Overview

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Register a new user | Public |
| POST | `/api/auth/login` | Login & receive JWT | Public |
| GET | `/api/members` | List members / pending requests | Manager |
| PATCH | `/api/members/:id/approve` | Approve/reject a member | Manager |
| POST | `/api/meals` | Add/update daily meal entry | Manager |
| GET | `/api/meals` | View meal records | All |
| POST | `/api/deposits` | Record a member deposit | Manager |
| POST | `/api/expenses` | Record mess expense | Manager |
| GET | `/api/dashboard/summary` | Meal rate, cost & balance summary | All |

---
 
## Deployment
 
[![Frontend](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com/)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)](https://render.com/)
[![Database](https://img.shields.io/badge/Database-Supabase-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)

---
<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/76856a28-1f5b-41a7-83aa-37cd8218069c" />
<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/8e087fed-9c6c-4d4e-a72c-495fd1e84f26" />
<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/beb4c9d6-4497-439a-a8e7-f97dee27d4c6" />
<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/2b9e6b18-eba1-4562-8076-5ef643e0895e" />
<img width="1327" height="696" alt="image" src="https://github.com/user-attachments/assets/4f831536-4f45-44ab-9f85-5fe7c6a12017" />

## Roadmap

- [ ] Mobile-responsive PWA support
- [ ] SMS/Email notifications for approvals & dues
- [ ] Monthly PDF report generation
- [ ] Multi-mess (multi-tenant) support

---

## Contributing

Contributions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## Contact

**Author:** Najmul Huda

[![Live Demo](https://img.shields.io/badge/Live%20Demo-2nd--home--2026.vercel.app-000000?logo=vercel&logoColor=white)](https://2nd-home-2026.vercel.app/)
[![Repo](https://img.shields.io/badge/GitHub-Najmul--Huda70%2F2nd--Home-181717?logo=github&logoColor=white)](https://github.com/Najmul-Huda70/2nd-Home)
