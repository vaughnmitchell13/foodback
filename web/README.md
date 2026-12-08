# Foodback web app

Run commands in `web/`. Install the locked dependencies with `npm ci` and start Next.js with `npm run dev`. The app uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the ignored `.env.local`. The secret key in the sibling `python/.env` belongs to the local ETL.

## Access

The app uses Supabase email/password and cookie sessions. The proxy checks the current Auth user with `getUser()` and forwards refreshed cookies. All app URLs require a confirmed, non-anonymous account whose current email ends in exactly `@wm.edu`. The public exceptions are login, signup, signup success, forgotten password, the email callback and the auth error page. The root redirects to the Commons menu at `/protected`. The menu and the password update page also check the account inside a request-time Suspense boundary.

The Before User Created hook is `public.enforce_wm_signup(jsonb)`. It normalizes the submitted email and rejects missing or ineligible addresses. The browser checks the same domain for immediate signup feedback. Local Supabase enables the hook and email confirmation in `supabase/config.toml`.

## Menu and dashboard

The protected navigation contains Menu (`/protected`), Dashboard (`/protected/dashboard`), Favorites (`/protected/favorites`), and Build-a-Plate (`/protected/build-a-plate`). Menu, Dashboard, and Build-a-Plate share hall, date, and meal filters. Opening a hall selects its latest published date through today in Williamsburg. If it has only future data, the first upcoming date is selected. On the current date, the default is the latest published meal whose regular service has started, or the first published meal before opening. Past dates show their last meal and upcoming dates show their first. When a hall or meal defaults to a different date, a notice names the date being shown. Explicit selections carry across navigation. Plate drafts are kept in the current tab for the verified account, hall, date, and meal.

Explore Caf lets diners select one Commons station at a time by location on the map or by name in the list. Stations without published dishes are dimmed on the map. Published stations without a mapped location appear below the map and in the list. The station menu shows the first four dishes, with a button to show the rest. Each dish has a serving details control for portion size, calories, protein, carbs, fat, and sodium. Votes and dish links are separate controls. Dish names, meal rankings, and Dashboard items link to `/protected/dishes/[offeringId]`.

Marketplace uses its published station names in a list. Each dish page loads the exact offering and its linked serving options, with a serving-size selector for calories, protein, carbohydrates, total fat, sodium, ingredients, and allergen information. Missing values are marked unavailable or not provided. Zero remains zero. The source's incomplete-allergen flag is displayed without implying that an empty statement means allergen-free. Serving choice persists through vote refreshes. Back to menu uses the offering's actual hall, date and meal, selects its station, and opens its serving details.

Popular for this meal shows up to three offerings with positive net scores below the menu for the selected date and meal. Dashboard shows up to five most-liked offerings with positive scores and five least-liked offerings with negative scores. The two lists never overlap. Unrated and zero-net-score offerings are excluded from both lists. Tied items with actual votes still contribute to the dashboard's total votes and rated-item count. Empty categories explain when no offerings have a positive or negative score yet. Equal scores use vote count, name, then offering ID as tie-breakers. Station names distinguish repeated dishes. No example ratings or fallback menu data are used.


## Favorites

The star between the voting buttons saves a recipe to the verified account, including before service opens. Every appearance of that recipe in the same hall shares the star. The Favorites page lists each saved recipe once per hall, with its station names and calories for each serving size. Removing a favorite clears the star throughout that hall. Apply the [favorites migration](../supabase/migrations/20261207000100_recipe_favorites.sql) before deploying the updated web app.

## Dish comments

Verified W&M users can submit up to 500 characters about an offering. The form explains automated screening, possible dashboard placement, peer anonymity and the administrator’s ability to identify the account. Each new submission requires acknowledgment. The author can check their latest submission on that dish and revise a rejected comment.

The database limits each account to five new submissions per ten minutes. Repeating the same text on the same offering within an hour is screened locally as spam, ignoring case and whitespace. Retrying a submission with the same ID is idempotent. A private worker checks for obvious email addresses and phone numbers and sends only the remaining comment text to OpenAI’s dedicated `omni-moderation-latest` endpoint. An unflagged result publishes the original text. Flagged comments stay private. Temporary failures keep a comment pending, with delayed retries and a shared cooldown. Keep `foodback_private` outside the exposed Data API schemas.

Earlier published comments receive local scores during migration. Earlier pending submissions retain their original notice and stay private until manually resolved or resubmitted with the new acknowledgment.

### How Student notes are selected

PostgreSQL scores each comment at publication. Score 0 covers stand-alone reactions and unrecognized descriptions. Score 1 covers a recognized general opinion tied to the dish, a time or a comparison. Score 2 requires a concrete observation. The database stores the first matching phrase for inspection. The latest migration also re-scores previously published comments in PostgreSQL. [Local scoring rules](../supabase/migrations/20261207000400_flexible_note_modifiers.sql)

The rules look for food or a dish component paired with a description of texture, taste, temperature or size. They also recognize portions with a quantity, preparation such as “made to order,” availability such as “sold out,” and fragments such as “crispy on the outside.” Catalog titles are masked during matching so names such as “Hot Dog” do not count as observations. Questions and common wishes, predictions and recollections are skipped within their clause. Negation stays in the evidence. The scorer has a finite English vocabulary and gives no extra weight to positive or negative wording.

English modifiers ending in `-ly` can appear before a recognized quality, alone or in combination. “The tofu was extremely dry” and “the tofu was surprisingly evenly seasoned” both qualify. Common shorter phrases such as “too” and “a little” also work. Words that suggest hearsay or uncertainty, such as “supposedly” and “possibly,” are excluded from that pattern. “The tofu was on a dry plate” describes the plate and earns no texture credit for the tofu.

For the selected hall, date and meal, the dashboard takes the newest published score-2 comment per offering and then the newest three across those offerings. Comment ID breaks equal-time ties. Each card links to the dish and shows the full original comment, including qualifications such as when the author ate it. Notes are eligible before the first vote.

### Activate automated screening on hosted Supabase

1. Confirm the project uses the Supabase Free plan with capacity for database, network and Edge Functions usage. The scheduler can invoke the worker at most once per minute, only when work is due. The dedicated OpenAI moderation endpoint is free and rate-limited. [OpenAI moderation](https://developers.openai.com/api/docs/models/omni-moderation-latest) · [Supabase Edge Function pricing](https://supabase.com/docs/guides/functions/pricing)
2. Create an OpenAI project API key with access to `POST /v1/moderations`. In **Supabase → Edge Functions → Secrets**, set `OPENAI_API_KEY` and `FOODBACK_MODERATION_WORKER_TOKEN`. Generate a random worker token, for example with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
3. In **Supabase Vault**, set `foodback_moderation_worker_token` to that same worker token and `foodback_project_url` to the project’s HTTPS API origin (for example, `https://<ref>.supabase.co`). Store the OpenAI key only in Edge Function secrets. [Supabase Vault](https://supabase.com/docs/guides/database/vault)
4. From the repository root, apply the migrations, deploy the worker, then install the named schedule. Deploy the updated web app alongside these changes so students see the new notice.

   ```powershell
   npx supabase@3 db push --remote
   npx supabase@3 functions deploy screen-comments
   npx supabase@3 db query --remote --file supabase/setup/schedule-comment-screening.sql
   ```

5. In a meal with no votes, submit a benign test observation such as “The crust stayed crisp under the sauce.” After a successful scheduler run, check that the author sees the published receipt and the dashboard shows the same full comment. Check **Cron** and the function’s invocation status if it stays pending. To pause dispatch, disable the `foodback-screen-comments` job in Supabase Cron. [Scheduler SQL](../supabase/setup/schedule-comment-screening.sql) · [Scheduled functions](https://supabase.com/docs/guides/functions/schedule-functions)

## Supabase setup

1. In **Authentication → Hooks**, keep **Before User Created** attached to `public.enforce_wm_signup`. The Auth service role `supabase_auth_admin` needs schema usage and function execution. Keep execution revoked from `PUBLIC`, `anon`, and `authenticated`.
2. In email provider settings, enable email/password, signups, and **Confirm email**. Keep unused sign-in providers and anonymous sign-ins off.
3. In **URL Configuration**, set the Site URL to the app origin. Allow the exact callback `http://localhost:3000/auth/confirm` for development and `https://<your-production-host>/auth/confirm` at deployment. Use consistent hosts and ports throughout a test.
4. For hosted **Confirm signup** and **Reset password** emails, use the [confirmation template](../supabase/templates/confirmation.html) and [recovery template](../supabase/templates/recovery.html). The local CLI loads these files directly. Both forms pass the callback URL as `RedirectTo`. Opening a link displays a confirmation button. Only submitting that form verifies the token and sets the session cookie, so ordinary email previews leave the link available to the student.
5. Configure **custom SMTP** for student signups and recovery. With the Supabase default sender, use an existing project-team member's own W&M inbox for a hosted smoke test. [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
6. A fresh database needs the four menu tables and their original permissive read policies before the [menu RLS migration](../supabase/migrations/20261109000100_verified_wm_menu_reads.sql) can run. That migration checks the current account and preserves service-role upserts. Keep `foodback_private` outside the Data API's exposed schemas. The [signup hook migration](../supabase/migrations/20261109000200_enforce_wm_signup.sql) installs the hook and its grants.

## Verify onboarding on Vercel

1. In Vercel, select **Add New → Project**, import the Foodback GitHub repository, and use the Hobby plan for the noncommercial student pilot. Choose `web` as the **Root Directory**, **Next.js** as the framework, and `main` as the production branch. [Deploy from Git](https://vercel.com/docs/git) · [Hobby plan](https://vercel.com/docs/plans/hobby)
2. Before deploying, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the **Production** environment using the hosted project's values from Supabase **Connect**. The importer and moderation worker use their own secrets in GitHub Actions and Supabase. Click **Deploy**. When the deployment is **Ready**, copy the project's stable production `.vercel.app` domain from **Settings → Domains**. [Vercel domains](https://vercel.com/docs/domains/working-with-domains)
3. Use that exact HTTPS origin for the Supabase **Site URL**, and add the origin followed by `/auth/confirm` to **Redirect URLs**. Complete the hook, email confirmation, template and SMTP settings above. Both signup and recovery use the same callback path. It reads the link type to choose the destination. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
4. In a private browser, open `/protected` on the production domain and verify it redirects to login. Sign up with a fresh `@wm.edu` address outside the Supabase project team. Check that access requires confirmation. Open the email in the same browser, press **Confirm email address**, verify that the production host shows `/protected`, then refresh, sign out, and sign back in.
5. Sign out and request a reset from `/auth/forgot-password`. Open the newest email, press **Continue to password reset**, and verify it takes you to `/auth/update-password` on the same host. Set a new password, sign out, and sign in with it. If only a project-team address receives mail, check the custom SMTP settings. If a link sends you to localhost, check the URL allowlist and both hosted email templates.

## Local smoke test

To use a running local Supabase stack with the menu schema provisioned, run `npx supabase@3 migration up` from the repo root and restart the stack to reload the Auth configuration. Point `web/.env.local` at the local API URL and publishable key reported by `npx supabase@3 status`, then restart Next.js. Open signup and recovery messages in [Mailpit](http://127.0.0.1:54324).

1. Open `http://localhost:3000/`, `/protected`, and `/auth/update-password` in a signed-out browser. Each should redirect to `/auth/login`.
2. At `/auth/sign-up`, try `student@dept.wm.edu` and `student@wm.edu.example`. Each should display the W&M validation message. With a fresh W&M address you control, sign up and check that login and direct menu access are denied before opening the confirmation email.
3. Open the confirmation link and press **Confirm email address**. Expect the Commons menu at `/protected`. If November 4, 2026 lunch has been imported, select that date and Lunch. Each change updates the menu immediately. Look for Plant-Based Chicken Nuggets under Root. Refresh, log out, revisit `/protected`, and sign back in with the password. Confirm that only the verified session reaches the menu.
4. Log out, request a reset from `/auth/forgot-password`, and open the recovery link twice before pressing **Continue to password reset** in one tab. Set a new password, log out and log back in with it. Submitting the same link a second time or submitting an expired link should reach the auth error page.
5. After applying the migration, query each menu table with the publishable key and a verified W&M user's session. It should return existing rows. An existing non-W&M or unconfirmed account with a valid test session should see zero rows. An anonymous caller should receive a permission error. Use the Data API or a role-scoped SQL test for this check.

For release validation, run `npm test` (Node 22.6+), `npm run lint`, `npm run build`, and `npx --no-install tsc --noEmit`. The ranking tests use isolated in-memory inputs and never seed or write to Supabase. For an authenticated smoke test, select a real imported date/meal and check that unrated dishes are absent from rankings, a first vote increases the count by one, changing direction changes the score without increasing the count, and clicking the selected vote clears it and decreases the count by one. Positive scores must only appear in Popular for this meal/Most liked; negative scores only in Least liked; tied scores in neither. Confirm the Menu/Dashboard/Build-a-Plate filters work. Star a recipe that appears at two stations in one hall. After signing in again, verify one Favorites card shows both station names and the calories for each serving. Remove it and check the stars at both stations. Refresh a plate draft and verify it returns only for the same account, date, and meal in that tab. The Commons ETL lives under `../python/` and uses Python 3.13 and its own uv lockfile.
