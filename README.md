# Subscription App (Stripe + MERN)

Full-stack subscription billing starter with an Express + TypeScript + MongoDB backend (JWT auth, user routes, subscription routes, Stripe checkout and webhook handling) and a React + Vite + TypeScript frontend.

## Structure

- `backend/` — Express REST API: `/api/auth`, `/api/users`, `/api/subscriptions`, `/api/webhooks/stripe`, `/health`
- `frontend/` — React + Vite + TypeScript app (UI scaffold)

## Backend Setup

```bash
cd backend
npm install
cp .env.example .env   # fill in MongoDB, JWT, and Stripe keys
npm run dev
```

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Never commit `.env` files containing real Stripe, JWT, or MongoDB credentials.
