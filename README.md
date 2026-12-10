# CollectWise — Invoice & Receivables Management System

CollectWise is an enterprise-grade accounts receivable and invoicing platform built for freelancers, agencies, and small businesses. It solves the critical business problem of tracking customer dues, issuing legally numbered invoices, accepting idempotent full and partial payment records, monitoring overdue debt, and preserving an immutable financial audit history.

---

## 1. System Architecture & Technical Decisions (For Viva Defense)

### 1.1 Integer Minor Units (Paisa Precision)
- **Problem**: IEEE 754 floating-point arithmetic causes floating-point bleed (e.g. `0.1 + 0.2 === 0.30000000000000004`), leading to catastrophic compounding rounding errors in accounting systems.
- **Solution**: CollectWise stores and calculates all financial figures (`subtotal`, `taxAmount`, `totalAmount`, `amountPaid`, `outstandingBalance`) strictly in **integer minor units** (Paisa for INR, where ₹1.00 = `100`).
- **Guarantee**: $100\%$ precision in subtraction, addition, and percentage rounding across all balances and reports.

### 1.2 Idempotent Payment Processing
- **Problem**: In distributed web environments, network drops, client retries, or user double-clicking can submit identical payment requests, double-counting collections and producing corrupted balances.
- **Implementation**:
  1. Clients supply a unique `Idempotency-Key` header with each payment request.
  2. The server hashes the request payload (`SHA-256`) along with `invoiceId` and checks the `IdempotencyRecord` collection scoped to the business workspace.
  3. **Duplicate Replay**: If the exact same key and payload are submitted, the server safely replays the cached 201/200 response with header `X-Idempotent-Replay: true` without recording another payment.
  4. **Payload Mismatch Conflict**: If an existing key is reused with a different amount or details, the server rejects it with `409 Conflict (IDEMPOTENCY_KEY_PAYLOAD_MISMATCH)`.
  5. **Concurrency Locks**: If a parallel request is currently executing under the key, subsequent requests receive `409 Conflict (CONCURRENT_REQUEST_IN_PROGRESS)`.
  6. **TTL Automatic Expiry**: Records automatically expire after 24 hours using MongoDB TTL index.

### 1.3 Immutable Financial Records & Controlled Reversals
- **Problem**: Silently updating or deleting payment documents breaks financial reconciliation and makes fraud detection impossible.
- **Solution**: Payments are strictly append-only. If a payment was recorded erroneously, an authorized Owner executes a **Controlled Reversal**:
  - Creates an immutable `PaymentReversal` audit record with a required justification.
  - Marks the original `Payment` status as `REVERSED`.
  - Atomically restores the invoice's `outstandingBalanceInPaisa` and recalculates the invoice state (`PARTIALLY_PAID` or `OVERDUE`/`ISSUED`).

### 1.4 Non-Overlapping Aging Report Buckets
Unpaid invoices are evaluated against their due dates and categorized into distinct, mutually exclusive aging brackets:
1. **Current (Not Yet Due)**
2. **1–30 Days Overdue**
3. **31–60 Days Overdue**
4. **61–90 Days Overdue**
5. **> 90 Days Overdue**

---

## 2. Technology Stack

- **Frontend**: React (Vite), JavaScript, Tailwind CSS, React Router v6, Axios, Recharts, Lucide Icons.
- **Backend**: Node.js, Express.js (Modular Monolith), MongoDB, Mongoose, Zod, JWT, bcryptjs, cookie-parser, node-cron.
- **Testing**: Jest, Supertest, Babel/Node ESM.

---

## 3. Getting Started & Setup

### 3.1 Prerequisites
- Node.js `v18+`
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 3.2 Backend Setup
```bash
cd server
npm install
npm run seed     # Seeds demo accounts, customers, invoices and payments
npm start        # Starts server on http://localhost:5001
```

### 3.3 Frontend Setup
```bash
cd client
npm install
npm run dev      # Starts Vite client on http://localhost:5173
```

---

## 4. Pre-configured Viva / Demo Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Business Owner** | `owner@collectwise.local` | `Admin@123` | Full administrative, reports, reversals, settings, voiding |
| **Staff / Accountant** | `accountant@collectwise.local` | `Staff@123` | Invoicing, payment recording, customer management |

---

## 5. Automated Tests

Run backend tests for financial arithmetic and idempotency guarantees:
```bash
cd server
npm test
```
**Test coverage includes:**
- Line item calculation in paisa and tax/discount aggregation.
- Rejection of payments missing `Idempotency-Key`.
- Partial payment reconciliation ($₹3,000$ against $₹10,000$).
- Idempotent replay verification (no double-counting).
- Idempotent payload mismatch conflict ($409$).
- Rejection of overpayments exceeding balance.
- Payment reversal and balance restoration.

---

## 6. API Reference (v1)

- **Auth**: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
- **Customers**: `GET /api/v1/customers`, `POST /api/v1/customers`, `GET /api/v1/customers/:id/summary`
- **Invoices**: `GET /api/v1/invoices`, `POST /api/v1/invoices`, `GET /api/v1/invoices/:id`, `POST /api/v1/invoices/:id/issue`, `POST /api/v1/invoices/:id/void`
- **Payments**: `POST /api/v1/invoices/:id/payments` (Requires `Idempotency-Key` header), `GET /api/v1/payments`, `POST /api/v1/payments/:id/reverse`
- **Reports**: `GET /api/v1/reports/overview`, `GET /api/v1/reports/aging`, `GET /api/v1/reports/collections`, `GET /api/v1/reports/export`
- **Reminders**: `GET /api/v1/reminders`, `POST /api/v1/reminders/trigger-sweep`
- **Audit Logs**: `GET /api/v1/audit-logs`
