# LogiFlow

LogiFlow is a smart logistics management platform with a React frontend, an Express API, and a SQLite database. It supports customer shipment bookings, administrator allocation, warehouse processing, delivery agent workflows, tracking, analytics, and support requests.

## Run locally

Install Node.js and npm, then open two terminals in the project folder.

**Backend**

```sh
cd backend
npm ci
cp .env.example .env
```

Set `SESSION_SECRET` in `backend/.env` to a random private value. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

```sh
npm run dev
```

**Frontend**

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The backend listens on port 5001 and initializes the local SQLite database automatically.

## Demo accounts

These accounts are seeded automatically for local demonstrations.

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@logiflow.test | Admin@123 |
| Customer | customer@logiflow.test | Customer@123 |
| Warehouse manager | warehouse@logiflow.test | Warehouse@123 |
| Delivery agent | agent@logiflow.test | Agent@123 |

Shipment data persists locally. Delivery routes and ETA calculations are approximate simulations, without live GPS integration.

## Build the frontend

```sh
cd frontend
npm run build
```

## Verify the application

```sh
npm --prefix backend test
npm --prefix frontend run build
```

The integration tests use an isolated database and exercise all four roles, including shipment booking, warehouse receiving and dispatch, route and delivery updates, returns, invoices, notifications, and sessions across a restart.

## Deploy to Vercel

Use `frontend` as the Vercel project root and enable inclusion of source files outside the root directory. The included Vercel configuration deploys the React application and a same-origin Express API.

Connect a persistent Turso database and configure the following production environment variables in Vercel:

- `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`
- `SESSION_SECRET` (a random secret of at least 32 characters)
- `FRONTEND_ORIGIN` (the deployed application origin)
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` to initialize an administrator in a fresh production database.

For a synthetic demo workspace, set `ENABLE_DEMO_DATA=true` and configure private `ADMIN_PASSWORD`, `WAREHOUSE_DEMO_PASSWORD`, `AGENT_DEMO_PASSWORD`, and `CUSTOMER_DEMO_PASSWORD` values of at least 12 characters. The same demo email addresses can be used with those private passwords. Public demo sign-in shortcuts are available only in local development.

The cloud database is independent of the local SQLite file. Database schema and optional demo records initialize automatically upon the first API request. Verify a deployment at `/api/health`.
