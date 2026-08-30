<p align="center">
  <img src="public/main-logo.png" alt="Loyalty Program Logo" width="180" />
</p>

# Loyalty Program Web Application

**Author:** Khairulanuar Khaidir  
**Project Type:** Junior Developer Take-Home Assessment  
**Technology Stack:** React 19, Node.js + Express, TypeScript, PostgreSQL (raw SQL via `pg` pool)  
**Status:** Curated, Clean, and Submission-Ready  

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Features](#2-features)
3. [Technology Stack](#3-technology-stack)
4. [Architecture & Design Decisions](#4-architecture--design-decisions)
5. [Prerequisites](#5-prerequisites)
6. [Installation & Setup](#6-installation--setup)
7. [Database Setup & Migration](#7-database-setup--migration)
8. [Running the Application](#8-running-the-application)
9. [Automated Testing](#9-automated-testing)
10. [Business Rules Enforcement](#10-business-rules-enforcement)
11. [API Endpoints](#11-api-endpoints)
12. [Project Structure](#12-project-structure)
13. [Security Analysis](#13-security-analysis)
14. [AI-Assisted Development Note](#14-ai-assisted-development-note)

---

## 1. Project Overview

This application is a full-stack Loyalty Program system where users can register, log in, upload purchase receipts, and receive vouchers automatically once their receipts are validated by an administrator.

The backend enforces strict database constraints, transaction isolation, and row-level locking to prevent concurrent double-approvals, double-clicks, and race conditions. The codebase is clean, professional, and minimal, focusing strictly on satisfying the take-home assessment requirements.

---

## 2. Features

### User Capabilities
- **Registration & Authentication:** Register with email OR phone number. Secure login using JWT tokens and salted PBKDF2 password hashing.
- **Dashboard:** At-a-glance counters for pending receipts, approved receipts, and available vouchers.
- **Receipt Upload:** Upload receipt images (JPEG, PNG, WEBP, GIF, SVG) or PDFs. Supports file size validation (max 5MB) and MIME type check. All new submissions default to `PENDING`.
- **Receipt History:** View only own submitted receipts with live status updates. IDOR protected.
- **Voucher Wallet:** View active, redeemed, or expired vouchers issued to the user. Features a visual card displaying the discount code and details.
- **User Settings:** Update profile details (Name, Email, Phone Number).

### Admin Capabilities
- **Admin Dashboard:** System-wide counters for pending receipts, approved receipts, rejected receipts, total vouchers issued, and total reward payout.
- **Receipt Review Queue:** List all submitted receipts. Search and filter by status.
- **Receipt Validation:** Review receipt details, preview uploaded images or PDFs directly, and Approve or Reject.

---

## 3. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide React, Motion (animations).
- **Backend:** Node.js, Express, TypeScript, `tsx` runner, `esbuild` for bundling.
- **Database:** PostgreSQL v14+ via raw SQL with parameterized queries using the native `pg` client.
- **Testing:** Custom integration test runner with 30 test cases targeting a live test database.

---

## 4. Architecture & Design Decisions

### High-Level Flow
```
[ React Client ] 
       │
       ▼ (REST API via HTTP JSON + Bearer JWT Authorization)
[ Express Routing & Middleware ]
       │  - Authentication check (authenticateToken)
       │  - Role-based Access Control (requireAdmin)
       ▼
[ Controller Layer ]
       │  - Request payload validation
       ▼
[ Service Layer (Business Logic) ]
       │  - Row-level Mutex locking (for concurrency safety)
       ▼
[ Database Access Layer ]
       │  - SQL transactions & SELECT FOR UPDATE locks
       ▼
[ PostgreSQL Database ]
```

### Major Design Decisions
1. **Raw SQL with Parameterization:** No ORM was used. Instead, we use native `pg` with raw parameterized SQL queries (`$1, $2, ...`) to guarantee SQL injection prevention while maintaining maximum visibility and performance.
2. **Stateless JWT Authorization:** Roles are checked from the token but verified against the database row in the authorization middleware to prevent token-forging role escalations.
3. **MIME & Upload Safety:** Image files are processed, compressed, and stored as Base64 data URLs in PostgreSQL. PDFs skip compression and are saved natively. Upload is limited to 5MB.
4. **Idempotence & State Integrity:** Receipts can only transition from `PENDING -> APPROVED` or `PENDING -> REJECTED`. Any attempt to modify a terminal state is blocked at the backend with an HTTP 409 conflict code.

---

## 5. Prerequisites

Before running the application, ensure you have the following installed:
- **Node.js** (v18 or higher) - [Download](https://nodejs.org/)
- **PostgreSQL** (v14 or higher) - [Download](https://www.postgresql.org/download/)
- **npm** (included with Node.js)

---

## 6. Installation & Setup

### Step 1: Install Dependencies
In the project root directory, run:
```bash
npm install
```

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit the `.env` file and customize the configurations:
- `JWT_SECRET`: A long random string for JWT signing.
- `DATABASE_URL`: Your PostgreSQL connection string (e.g., `postgresql://postgres:your_password@localhost:5432/loyalty_db`).

---

## 7. Database Setup & Migration

### Step 1: Create Database
Ensure PostgreSQL is running, connect to it, and create a new database:
```sql
CREATE DATABASE loyalty_db;
```

### Step 2: Run Schema Migrations
Apply the migrations using:
```bash
npm run migrate
```
This runs the migration runner, establishing the schema under `schema_migrations`, executing:
- `001_initial_schema.sql` (Tables `users`, `receipts`, `vouchers`)
- `002_phone_registration.sql` (Modifies fields to allow registration via phone number)
- `002_add_unique_order_constraint.sql` (Restricts duplicate order submissions per user)

### Step 3: Seed Database
Insert default demo users and administrative accounts:
```bash
npm run seed
```

#### Seed Demo Accounts:
| Role | Email | Password | Phone |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@loyaltypro.com` | `AdminPassword123!` | `+60123456789` |
| **Member 1** | `khairul@loyaltypro.com` | `UserPassword123!` | `+60198765432` |
| **Member 2** | `sarah@loyaltypro.com` | `UserPassword123!` | `+60112233445` |

*Note: You can customize these defaults in `.env` before running the seed script.*

---

## 8. Running the Application

### Development Mode
Runs the backend Express API and the Vite frontend dev server concurrently:
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

### Production Mode
Builds client files and bundles the server script:
```bash
npm run build
```
```bash
npm start
```

---

## 9. Automated Testing

The project contains 30 backend integration tests that verify database constraints, authentication, API routes, RBAC protection, receipt lifecycle, and high-concurrency race conditions.

To run the full test suite, ensure your `.env` contains a valid `DATABASE_URL` and run:
```bash
npm test
```
To run linting and type checks:
```bash
npm run lint
```

---

## 10. Business Rules Enforcement

All core business invariants are strictly enforced by the backend Express layer and verified in integration tests:
1. **Rule 1 — Approved Receipt:** Approving a receipt transitions it to `APPROVED` and generates exactly one voucher.
2. **Rule 2 — Rejected Receipt:** Rejecting a receipt transitions it to `REJECTED` and generates zero vouchers.
3. **Rule 3 — Terminal State:** Once a receipt is APPROVED or REJECTED, its state is locked and cannot be changed.
4. **Rule 4 — Concurrency Protection:** Under high concurrent approval attempts (e.g., simultaneous double-clicks), the database locks the receipt row (`SELECT FOR UPDATE`) and checks the status, ensuring a duplicate voucher is never generated. A `UNIQUE(receipt_id)` database constraint acts as a final safety boundary.

---

## 11. API Endpoints

### Authentication
- `POST /api/auth/register` - Register with email or phone number.
- `POST /api/auth/login` - Authenticate and retrieve JWT token.
- `POST /api/auth/logout` - Clear token session.
- `GET /api/auth/me` - Get current user profile.

### User Functions
- `GET /api/me` - Get detailed user profile.
- `PATCH /api/me` - Update name, email, or phone.
- `POST /api/receipts` - Upload receipt (Base64 file & metadata).
- `GET /api/receipts` - Retrieve list of own receipts.
- `GET /api/vouchers` - Retrieve list of own vouchers.

### Administrative Functions (Admin role required)
- `GET /api/admin/stats` - Retrieve administrative dashboard statistics.
- `GET /api/admin/receipts` - Retrieve all receipts in the system.
- `POST /api/admin/receipts/:id/approve` - Approve receipt (triggers voucher creation).
- `POST /api/admin/receipts/:id/reject` - Reject receipt (requires reason).
- `GET /api/admin/vouchers` - Retrieve all vouchers in the system.

---

## 12. Project Structure

```
loyalty-program/
├── REPORTS/                    # Assessment requirements and verification reports
├── public/                     # Static files (logo, favicon, sample receipts)
│   └── assets/                 # Sample receipts used for demo uploads
├── src/
│   ├── client/                 # React frontend
│   │   ├── components/         # Common UI components (admin, receipts, vouchers)
│   │   ├── context/            # Authentication context
│   │   ├── pages/              # Single-page application views
│   │   ├── services/           # Fetch-based API client
│   │   └── utils/              # Client-side formatters and helpers
│   ├── server/                 # Express backend
│   │   ├── __tests__/          # Concurrency, Auth, and DB Integration tests
│   │   ├── config/             # Environment setup
│   │   ├── controllers/        # Express route handlers
│   │   ├── db/                 # Migrations, seed scripts, and DB connection
│   │   ├── middleware/         # Security, role, and error middlewares
│   │   ├── routes/             # API routing
│   │   ├── services/           # Core business services
│   │   └── utils/              # Crypto and Custom error models
│   └── shared/                 # Shared TypeScript models
├── tsconfig.json               # TypeScript config
├── vite.config.ts              # Vite bundle configurations
└── package.json                # Project dependencies and script commands
```

---

## 13. Security Analysis

- **Authentication:** Salted PBKDF2 hash (100,000 iterations) prevents rainbow-table password lookups. HS256 signed JWT prevents client tampering.
- **Authorization:** Express routing applies RBAC middleware. Database checks verified resource ownership (receipt owner ID matches JWT subject) to completely block Insecure Direct Object Reference (IDOR) attacks.
- **Database Safety:** Complete parameterized query schema prevents SQL Injection entirely.
- **Upload Security:** Strict validation on file size limits (5MB) and MIME type allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/svg+xml`, `application/pdf`).

---

## 14. AI-Assisted Development Note

AI-assisted development tools (Claude, ChatGPT) were used during the development of this project for:
- Structuring and organizing the React frontend components and Express API routes.
- Writing raw SQL migration DDL schemas.
- Designing the custom transactional concurrency test suites.
- Code documentation, reviews, and formatting.

*All generated code has been fully reviewed, understood, and audited by the project owner.*
