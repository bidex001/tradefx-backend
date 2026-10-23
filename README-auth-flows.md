# Account email and password flows

1. Run `supabase-auth-action-tokens.sql` in the Supabase SQL editor.
2. Set `RESEND_API_KEY` and `AUTH_EMAIL_FROM` in the backend environment. The sender domain must be verified with Resend.
3. Set `FRONTEND_URL` to the public frontend origin (comma-separated origins are supported by CORS; the first is used to build email links).
4. Restart the backend and frontend. Admin activity alerts are sent to every admin account with an email address in the `users` table.

Action links expire after one hour. The backend stores only SHA-256 hashes of random one-time tokens. Users must verify their address before signing in or requesting/using password resets. Unknown addresses receive a generic reset response; known unverified accounts are told to verify before requesting a reset. Admin activity emails are sent for new registrations, successful sign-ins, deposit requests and approvals, withdrawal requests, and package activation transactions.
