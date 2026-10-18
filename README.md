# Wallet backend

Express API for the Real Capital Trading client and administrator portals.

## Local setup

1. Run `npm ci`.
2. Copy `.env.example` to `.env` and set the Supabase URL, server-only service role key, and a long random JWT secret.
3. Run `npm run dev`; the API listens on port `5000` by default.
4. Set `FRONTEND_URL=http://localhost:3000` for the local frontend.

Never expose `SUPABASE_SECRET_KEY` or `JWT_SECRET` to browser code. The Supabase service role key bypasses row-level security and belongs only in the backend environment.

## Routes

- `GET /` — API health check.
- `POST /api/auth/signup`, `POST /api/auth/login` — account creation and sign-in.
- `/api/user` — authenticated profile, referrals, packages, and notification routes.
- `/api/transactions` — signed-in user transaction history.
- `/api/deposits` — authenticated deposit methods/history and admin review routes.
- `/api/withdrawals` — signed-in user withdrawal requests and history.
- `/api/admin` — administrator dashboard, users, adjustments, activity, and package expiration.
- `GET /api/test-db` — local diagnostic only; disabled when `NODE_ENV=production`.

All protected routes require `Authorization: Bearer <JWT>`. Administrator routes also require the user's `admin` role.

## Supabase requirements

The application expects the tables used in `src/controllers` and the database functions `get_admin_dashboard_stats`, `approve_deposit`, `activate_package`, and `expire_user_packages`. Deposit requests also require active rows in `deposit_settings`. The SQL definitions and schema are managed in Supabase and are not part of this repository; verify them in the target project before production deployment.

## Production deployment

- Set `NODE_ENV=production`, `PORT`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `JWT_SECRET` (at least 32 characters), and the deployed frontend origin in `FRONTEND_URL`.
- Serve the API over HTTPS and set `FRONTEND_URL` to the exact browser origin. Multiple allowed origins can be comma-separated.
- Auth routes have IP-based request limits. If the service runs behind a reverse proxy, configure Express trusted proxy settings for that hosting platform before relying on IP limits.
- Withdrawal creation records a pending request; it does not transfer funds. This repository does not include admin withdrawal review, payout execution, or a password-reset email service.

## Commands

- `npm run dev` — development with nodemon
- `npm start` — start the API
