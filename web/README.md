# Foodback web app

Run commands in `web/`. Install the locked dependencies with `npm ci` and start Next.js with `npm run dev`. The app uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the ignored `.env.local`. The secret key in the sibling `python/.env` belongs to the local ETL.

## Access

The existing App Router scaffold uses Supabase email/password and cookie sessions. The proxy checks the current Auth user with `getUser()` and forwards refreshed cookies. All app URLs require a confirmed, non-anonymous account whose current email ends in exactly `@wm.edu`. The public exceptions are login, signup, signup success, forgotten password, the email callback and the auth error page. The root redirects to the shell at `/protected`. The shell and the password update page also check the account inside a request-time Suspense boundary.

The hosted Before User Created hook is `public.enforce_wm_signup(jsonb)`. It normalizes the submitted email and rejects missing or ineligible addresses. The browser checks the same domain for immediate signup feedback. Keep email confirmation enabled.

## Supabase setup

1. In **Authentication → Hooks**, keep **Before User Created** attached to `public.enforce_wm_signup`. The Auth service role `supabase_auth_admin` needs schema usage and function execution. Keep execution revoked from `PUBLIC`, `anon`, and `authenticated`.
2. In email provider settings, enable email/password, signups, and **Confirm email**. Keep unused sign-in providers and anonymous sign-ins off.
3. In **URL Configuration**, set the Site URL to the app origin. Allow the exact callback `http://localhost:3000/auth/confirm` for development and `https://<your-production-host>/auth/confirm` at deployment. Use consistent hosts and ports throughout a test.
4. In the **Confirm signup** email template use the first link below. In **Reset password** use the second. Both forms pass the full allowlisted callback URL as `RedirectTo`. The handler verifies the token hash on the server, writes the session cookie and chooses the destination from the verified operation.

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Confirm your Foodback account</a>
   ```

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">Reset your Foodback password</a>
   ```

5. Configure **custom SMTP** for student signups and recovery. With the Supabase default sender, use an existing project-team member's own W&M inbox for a hosted smoke test. [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
6. Review and apply `../supabase/migrations/20261109000100_verified_wm_menu_reads.sql` as the database administrator. It assumes the four existing menu tables and their permissive authenticated read policies. It adds a restrictive check against the current row in `auth.users`, narrows table grants to authenticated reads, and retains service-role upserts. Keep `foodback_private` outside Data API exposed schemas. On a new database, provision the menu schema, the permissive read policies, and the signup hook before this migration.

## Local smoke test

1. Open `http://localhost:3000/`, `/protected`, and `/auth/update-password` in a signed-out browser. Each should redirect to `/auth/login`.
2. At `/auth/sign-up`, try `student@dept.wm.edu` and `student@wm.edu.example`. Each should display the W&M validation message. With a fresh W&M address you control, sign up and check that login and direct shell access are denied before opening the confirmation email.
3. Open the confirmation link. Expect the Foodback shell at `/protected`. Refresh, log out, revisit `/protected`, and sign back in with the password. Confirm that only the verified session reaches the shell.
4. Log out, request a reset from `/auth/forgot-password`, and open the recovery email. Set a new password, log out and log back in with it. A consumed or expired link should reach the auth error page.
5. After applying the migration, query each menu table with the publishable key and a verified W&M user's session. It should return existing rows. An existing non-W&M or unconfirmed account with a valid test session should see zero rows. An anonymous caller should receive a permission error. Use the Data API or a role-scoped SQL test for this check.

For release validation, run `npm run lint`, `npm run build`, and `npx --no-install tsc --noEmit`. The Commons ETL lives under `../python/` and uses Python 3.13 and its own uv lockfile.
